import React, { useEffect, useState } from 'react';
import { SocketContext } from './socketContextValue';
import { io, Socket } from 'socket.io-client';
import toast from 'react-hot-toast';
import { supabase } from '../supabaseClient';
import { SERVER_URL } from '../services/apiService';
import { errorText } from '../services/errors';

export const SocketProvider: React.FC<{ children: React.ReactNode, userId?: string }> = ({ children, userId }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!userId) return;

    // ŁĄCZYMY SIĘ Z BACKENDEM
    // TOKEN POBIERANY PRZY KAŻDYM (RE)POŁĄCZENIU, ŻEBY ZAWSZE BYŁ ŚWIEŻY
    const newSocket = io(SERVER_URL, {
      auth: async (cb) => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          cb({ token: session?.access_token ?? '' });
        } catch {
          cb({ token: '' });
        }
      },
    });
    
    newSocket.on('connect', () => {
      setConnected(true);
      console.log('Połączono z WebSocket');
      // IDENTYFIKUJEMY SIĘ NA SERWERZE
      newSocket.emit('identify', userId);
    });

    // OBSŁUGA POWIADOMIEŃ NA ŻYWO (TOAST)
    newSocket.on('receive_notification', (data: { title: string, content: string }) => {
      toast.success(`${data.title}: ${data.content}`, {
        duration: 5000,
        position: 'top-right',
      });
    });

    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    newSocket.on('connect_error', (err) => {
      console.error('Połączenie WebSocket odrzucone:', errorText(err));
      setConnected(false);
      // Socket.IO nie ponawia połączenia odrzuconego przez serwer (np. chwilowa awaria
      // weryfikacji tokenu), więc robimy to sami.
      if (!newSocket.active) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(() => newSocket.connect(), 5000);
      }
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    // Połączenie powstaje w efekcie, więc dopiero tu można je udostępnić komponentom
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(newSocket);

    return () => {
      clearTimeout(retryTimer);
      newSocket.close();
    };
  }, [userId]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};
