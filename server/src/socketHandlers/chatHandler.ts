import { Server, Socket } from 'socket.io';
import { supabaseAdmin, supabasePublic } from '../config/supabase';
import { MessageRepository } from '../repositories/messageRepository';

// PRZECHOWUJEMY ZALOGOWANYCH UŻYTKOWNIKÓW W PAMIĘCI (ID -> STATUS)
// Licznik połączeń na użytkownika, żeby zamknięcie jednej karty nie wyłączało statusu online.
const onlineUsers = new Map<string, number>();

interface AuthedUser {
  id: string;
  email: string | null;
}

const extractToken = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const token = raw.replace(/^Bearer\s+/i, '').trim();
  return token || null;
};

// Weryfikuje token JWT w Supabase i zwraca użytkownika (albo null).
const verifyToken = async (raw: unknown): Promise<AuthedUser | null> => {
  const token = extractToken(raw);
  if (!token) return null;
  try {
    const { data: { user }, error } = await supabasePublic.auth.getUser(token);
    if (error || !user) return null;
    return { id: user.id, email: user.email ?? null };
  } catch {
    return null;
  }
};

// Czy użytkownik może wejść do zespołu: właściciel, zaakceptowany członek albo root/admin.
const canAccessTeam = async (userId: string, teamId: string): Promise<boolean> => {
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();
  if (profile && ['root', 'admin'].includes(profile.role)) return true;

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('id')
    .eq('id', teamId)
    .eq('owner_id', userId)
    .maybeSingle();
  if (team) return true;

  const { data: membership } = await supabaseAdmin
    .from('team_members')
    .select('user_id')
    .eq('team_id', teamId)
    .eq('user_id', userId)
    .eq('status', 'accepted')
    .maybeSingle();
  return !!membership;
};

// Middleware Socket.IO: odrzuca połączenie bez ważnego tokenu (handshake.auth.token).
export const socketAuthMiddleware = async (socket: Socket, next: (err?: Error) => void) => {
  const user = await verifyToken(socket.handshake.auth?.token);
  if (!user) return next(new Error('Nieautoryzowany'));
  socket.data.user = user;
  next();
};

export const registerChatHandlers = (io: Server, socket: Socket) => {
  const sessionUser = socket.data.user as AuthedUser | undefined;
  if (!sessionUser) {
    socket.disconnect(true);
    return;
  }

  // Tożsamość pochodzi WYŁĄCZNIE ze zweryfikowanego tokenu, nigdy z danych od klienta.
  socket.join(`user_${sessionUser.id}`);
  onlineUsers.set(sessionUser.id, (onlineUsers.get(sessionUser.id) || 0) + 1);
  io.emit('online_users_list', Array.from(onlineUsers.keys()));
  console.log(`Użytkownik ${sessionUser.id} jest ONLINE`);

  // Ponowna weryfikacja tokenu (wygasa po ~1h); musi należeć do tego samego użytkownika co gniazdo.
  const reverify = async (token: unknown): Promise<AuthedUser | null> => {
    const user = await verifyToken(token);
    if (!user || user.id !== sessionUser.id) return null;
    return user;
  };

  // DOŁĄCZANIE DO POKOJU ZESPOŁU
  socket.on('join_team', async (data: { token: string; teamId: string }, ack?: (res: { ok: boolean; error?: string }) => void) => {
    try {
      const user = await reverify(data?.token);
      if (!user) return ack?.({ ok: false, error: 'Nieautoryzowany' });

      if (typeof data?.teamId !== 'string' || !data.teamId) {
        return ack?.({ ok: false, error: 'Nieprawidłowy zespół' });
      }
      if (!(await canAccessTeam(user.id, data.teamId))) {
        return ack?.({ ok: false, error: 'Brak dostępu do zespołu' });
      }

      socket.join(`team_${data.teamId}`);
      ack?.({ ok: true });
    } catch (err) {
      console.error('Błąd join_team:', err);
      ack?.({ ok: false, error: 'Błąd serwera' });
    }
  });

  // WYSYŁANIE WIADOMOŚCI
  socket.on('send_message', async (data: {
    token: string;
    teamId?: string;
    receiverId?: string;
    content: string;
  }) => {
    try {
      const user = await reverify(data?.token);
      if (!user) return;

      if (typeof data.content !== 'string' || !data.content.trim() || data.content.length > 5000) return;

      const messageRepo = new MessageRepository(supabaseAdmin);
      const normalizedTeamId = data.teamId === 'global' ? null : data.teamId || null;

      // Wiadomość do zespołu tylko dla jego członków.
      if (normalizedTeamId && !(await canAccessTeam(user.id, normalizedTeamId))) return;

      const messagePayload = {
        sender_id: user.id,
        sender_email: user.email,
        content: data.content,
        team_id: normalizedTeamId,
        receiver_id: data.receiverId || null,
        created_at: new Date().toISOString()
      };

      await messageRepo.saveMessage({
        sender_id: user.id,
        receiver_id: data.receiverId || null,
        team_id: normalizedTeamId,
        sender_email: user.email,
        content: data.content
      });

      if (normalizedTeamId) {
        io.to(`team_${normalizedTeamId}`).emit('new_message', messagePayload);
      } else if (!data.receiverId) {
        io.emit('new_message', messagePayload);
      }

      if (data.receiverId) {
        io.to(`user_${data.receiverId}`).emit('new_private_message', messagePayload);
      }

    } catch (err) {
      console.error('Błąd socket:', err);
    }
  });

  // Zachowane dla zgodności ze starym klientem: ID z klienta jest ignorowane,
  // a status online wynika ze zweryfikowanego tokenu ustawionego przy połączeniu.
  socket.on('identify', () => {
    io.emit('online_users_list', Array.from(onlineUsers.keys()));
  });

  // PROŚBA O LISTĘ (na start)
  socket.on('get_online_users', () => {
    socket.emit('online_users_list', Array.from(onlineUsers.keys()));
  });

  // ROZŁĄCZENIE
  socket.on('disconnect', () => {
    const count = (onlineUsers.get(sessionUser.id) || 1) - 1;
    if (count <= 0) {
      onlineUsers.delete(sessionUser.id);
    } else {
      onlineUsers.set(sessionUser.id, count);
    }
    io.emit('online_users_list', Array.from(onlineUsers.keys()));
    console.log(`Użytkownik ${sessionUser.id} jest OFFLINE`);
  });
};
