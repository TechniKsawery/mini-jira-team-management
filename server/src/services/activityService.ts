import { supabaseAdmin } from '../config/supabase';

// Starsze wersje zapisywały historię jako zadania w tym ukrytym projekcie.
const LEGACY_LOG_PROJECT_ID = '00000000-0000-0000-0000-000000000000';
const HISTORY_LIMIT = 50;

export class ActivityService {
  // LOGOWANIE AKTYWNOŚCI
  static async log(_ignored: any, userId: string, action: string, targetId?: string) {
    const { error } = await supabaseAdmin
      .from('activities')
      .insert([{ user_id: userId, action, resource_id: targetId || null }]);

    // Brak wpisu w historii nie może przerwać właściwej operacji
    if (error) console.error('Błąd logowania aktywności:', error);
  }

  // POBIERANIE HISTORII
  async getHistory(_ignored: any) {
    const [current, legacy] = await Promise.all([
      supabaseAdmin
        .from('activities')
        .select('id, user_id, action, resource_id, created_at')
        .order('created_at', { ascending: false })
        .limit(HISTORY_LIMIT),
      supabaseAdmin
        .from('tasks')
        .select('id, assigned_to, title, description, created_at')
        .eq('project_id', LEGACY_LOG_PROJECT_ID)
        .order('created_at', { ascending: false })
        .limit(HISTORY_LIMIT)
    ]);
    if (current.error) throw current.error;
    if (legacy.error) throw legacy.error;

    const entries = [
      ...current.data.map(a => ({ id: a.id, action: a.action, target_id: a.resource_id, created_at: a.created_at, userId: a.user_id })),
      ...legacy.data.map(t => ({ id: t.id, action: t.title, target_id: t.description, created_at: t.created_at, userId: t.assigned_to }))
    ]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, HISTORY_LIMIT);

    // Pobieramy emaile użytkowników
    const userIds = Array.from(new Set(entries.map(e => e.userId).filter(Boolean)));
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id, email')
      .in('id', userIds);

    return entries.map(({ userId, ...entry }) => ({
      ...entry,
      profiles: profiles?.find(p => p.id === userId) || { email: 'System' }
    }));
  }
}
