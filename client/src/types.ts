// Kształty danych zwracanych przez serwer i Supabase.

export interface Profile {
  id: string;
  email: string;
  full_name?: string | null;
  role: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  team_id?: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  project_id: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  pending_assignee?: string | null;
  pending_assignee_name?: string | null;
  is_approved?: boolean | null;
  deadline?: string | null;
  created_at: string;
}

export interface Member {
  user_id: string;
  status?: string;
  role_in_team?: string;
  profiles?: { email: string; role: string; full_name?: string | null };
}

export interface Team {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  members?: Member[];
}

export interface Invitation {
  team_id: string;
  teams: { id: string; name: string };
}

export interface Message {
  id?: string;
  sender_id: string;
  sender_email?: string | null;
  receiver_id?: string | null;
  team_id?: string | null;
  content: string;
  created_at: string;
}

export interface Comment {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: { email: string; full_name?: string | null } | null;
}

export interface Activity {
  id: string;
  action: string;
  target_id?: string | null;
  created_at: string;
  profiles?: { email: string };
}
