import { supabaseAdmin } from '../config/supabase';
import { HttpError } from '../utils/httpError';

// Backend łączy się z bazą kluczem service_role, który omija RLS,
// dlatego każdy dostęp do zespołu, projektu i zadania sprawdzamy tutaj.
export interface Requester {
  id: string;
  role: string;
}

export const isGlobalAdmin = (role: string) => ['root', 'admin'].includes(role);
export const isPrivileged = (role: string) => ['root', 'admin', 'moderator'].includes(role);

export const isTeamMember = async (userId: string, teamId: string): Promise<boolean> => {
  const { data: membership, error } = await supabaseAdmin
    .from('team_members')
    .select('user_id')
    .eq('team_id', teamId)
    .eq('user_id', userId)
    .eq('status', 'accepted')
    .maybeSingle();
  if (error) throw error;
  return !!membership;
};

// Zwraca zespół, jeśli użytkownik może go widzieć: root/admin, właściciel albo zaakceptowany członek.
export const requireTeamAccess = async (user: Requester, teamId: string) => {
  const { data: team, error } = await supabaseAdmin
    .from('teams')
    .select('id, name, owner_id')
    .eq('id', teamId)
    .maybeSingle();
  if (error) throw error;
  if (!team) throw new HttpError(404, 'Nie znaleziono zespołu.');
  if (isGlobalAdmin(user.role) || team.owner_id === user.id || (await isTeamMember(user.id, teamId))) return team;
  throw new HttpError(403, 'Brak dostępu do zespołu.');
};

// Zwraca projekt, jeśli użytkownik może go widzieć: root/admin, właściciel albo członek zespołu projektu.
export const requireProjectAccess = async (user: Requester, projectId: string) => {
  const { data: project, error } = await supabaseAdmin
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .maybeSingle();
  if (error) throw error;
  if (!project) throw new HttpError(404, 'Projekt nie istnieje.');
  if (isGlobalAdmin(user.role) || project.owner_id === user.id) return project;
  if (project.team_id && (await isTeamMember(user.id, project.team_id))) return project;
  throw new HttpError(403, 'Brak dostępu do projektu.');
};

// Zwraca zadanie razem z jego projektem, jeśli użytkownik ma dostęp do projektu.
export const requireTaskAccess = async (user: Requester, taskId: string) => {
  const { data: task, error } = await supabaseAdmin
    .from('tasks')
    .select('*')
    .eq('id', taskId)
    .maybeSingle();
  if (error) throw error;
  if (!task) throw new HttpError(404, 'Zadanie nie istnieje.');
  const project = await requireProjectAccess(user, task.project_id);
  return { task, project };
};

// Zadanie można przypisać tylko właścicielowi projektu albo członkowi jego zespołu.
export const requireAssignable = async (project: { owner_id: string; team_id: string | null }, assigneeId?: string | null) => {
  if (!assigneeId || assigneeId === project.owner_id) return;
  if (project.team_id && (await isTeamMember(assigneeId, project.team_id))) return;
  throw new HttpError(400, 'Zadanie można przypisać tylko członkowi zespołu projektu.');
};
