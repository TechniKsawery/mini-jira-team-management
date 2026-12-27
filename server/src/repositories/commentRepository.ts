import { supabaseAdmin } from '../config/supabase';

export class CommentRepository {
  async getByTask(taskId: string) {
    const { data: comments, error } = await supabaseAdmin
      .from('comments')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    if (!comments.length) return [];

    // Autorów pobieramy osobno: comments.user_id wskazuje na auth.users, a nie na profiles,
    // więc baza nie potrafi połączyć tych tabel w jednym zapytaniu.
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name')
      .in('id', Array.from(new Set(comments.map(c => c.user_id))));

    if (profilesError) throw profilesError;
    return comments.map(c => ({ ...c, profiles: profiles.find(p => p.id === c.user_id) || null }));
  }

  async create(commentData: { task_id: string; user_id: string; content: string }) {
    const { data, error } = await supabaseAdmin
      .from('comments')
      .insert([commentData])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async delete(id: string) {
    const { error } = await supabaseAdmin
      .from('comments')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}
