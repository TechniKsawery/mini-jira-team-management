// Atrapa Supabase, API i Socket.IO dla wersji demo (GitHub Pages nie uruchamia Node.js).
// Odtwarza reguły z server/src (role, dostęp do zespołów, zatwierdzanie zadań)
// na danych zapisanych w localStorage przeglądarki.
import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js';
import api from '../services/apiService';
import { setSocketFactory, type AppSocket } from '../services/socket';
import { setSupabaseClient } from '../supabaseClient';
import type { Message, Profile, Project, Task, Team } from '../types';
import { showDemoBanner } from './banner';
import { createDemoDb, DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoDb } from './data';

const STORAGE_KEY = 'mini-jira-demo-db';
const SESSION_KEY = 'mini-jira-demo-user';
const MAX_FILE_SIZE = 1024 * 1024;

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const load = (): DemoDb => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as DemoDb;
  } catch {
    // Uszkodzony zapis: zaczynamy od danych początkowych
  }
  return createDemoDb();
};

let db = load();

const save = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Brak miejsca w przeglądarce: zmiany działają do odświeżenia strony
  }
};

const newRow = () => ({ id: crypto.randomUUID(), created_at: new Date().toISOString() });
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const newestFirst = <T extends { created_at: string }>(rows: T[]) => [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
const findUser = (id?: string | null) => db.users.find((user) => user.id === id);
const nameOf = (id?: string | null) => {
  const user = findUser(id);
  return user ? user.full_name || user.email : null;
};

// ------------------------------------------------------------------------------
// Supabase: sesja i tabela profiles (tylko to, czego klient używa bezpośrednio)
// ------------------------------------------------------------------------------
const currentUser = () => findUser(localStorage.getItem(SESSION_KEY));

const sessionOf = (user?: Profile) =>
  user ? ({ access_token: user.id, user: { id: user.id, email: user.email } } as Session) : null;

const authListeners = new Set<(event: AuthChangeEvent, session: Session | null) => void>();
const setSession = (user?: Profile) => {
  if (user) localStorage.setItem(SESSION_KEY, user.id);
  else localStorage.removeItem(SESSION_KEY);
  authListeners.forEach((listener) => listener(user ? 'SIGNED_IN' : 'SIGNED_OUT', sessionOf(user)));
};

const demoSupabase = {
  auth: {
    getSession: async () => ({ data: { session: sessionOf(currentUser()) } }),
    getUser: async () => ({ data: { user: sessionOf(currentUser())?.user ?? null } }),
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      const user = db.users.find((u) => u.email === text(email));
      const isSeeded = DEMO_ACCOUNTS.some((account) => account.email === user?.email);
      // Hasła kont założonych w demo nie zapisujemy, więc przyjmują dowolne
      if (!user || (isSeeded && password !== DEMO_PASSWORD)) return { error: { message: 'Niepoprawny e-mail lub hasło.' } };
      setSession(user);
      return { error: null };
    },
    signUp: async ({ email, password }: { email: string; password: string }) => {
      if (password.length < 6) return { error: { message: 'Hasło musi mieć co najmniej 6 znaków.' } };
      if (db.users.some((u) => u.email === text(email))) return { error: { message: 'Konto o tym adresie już istnieje.' } };
      db.users.push({ id: crypto.randomUUID(), email: text(email), full_name: null, role: 'user' });
      save();
      return { error: null };
    },
    signOut: async () => {
      setSession();
      return { error: null };
    },
    onAuthStateChange: (listener: (event: AuthChangeEvent, session: Session | null) => void) => {
      authListeners.add(listener);
      return { data: { subscription: { unsubscribe: () => authListeners.delete(listener) } } };
    },
  },
  from: () => ({
    select: () => ({
      eq: (_column: string, id: string) => ({ single: async () => ({ data: structuredClone(findUser(id) ?? null), error: null }) }),
    }),
    update: (changes: Partial<Profile>) => ({
      eq: async (_column: string, id: string) => {
        Object.assign(findUser(id) ?? {}, changes);
        save();
        return { error: null };
      },
    }),
  }),
};

// ------------------------------------------------------------------------------
// Socket.IO: czat, lista osób online i powiadomienia
// ------------------------------------------------------------------------------
type Listener = (payload: unknown) => void;
const listeners = new Map<string, Set<Listener>>();
const deliver = (event: string, payload?: unknown, delay = 30) =>
  setTimeout(() => listeners.get(event)?.forEach((listener) => listener(payload)), delay);

const notify = (title: string, content: string) => deliver('receive_notification', { title, content });
const isOnline = (id: string) => ['u-mod', 'u-ola', currentUser()?.id].includes(id);

const addMessage = (sender: Profile, content: string, receiver_id: string | null): Message => {
  const message = { ...newRow(), sender_id: sender.id, sender_email: sender.email, receiver_id, team_id: null, content };
  db.messages.push(message);
  save();
  return message;
};

function sendMessage({ content, receiverId }: { content: string; receiverId?: string }) {
  const sender = currentUser();
  if (!sender || !text(content)) return;
  const message = addMessage(sender, content, receiverId ?? null);
  if (!receiverId) {
    deliver('new_message', message);
    return;
  }
  const receiver = findUser(receiverId);
  if (receiver) {
    setTimeout(() => {
      deliver('new_private_message', addMessage(receiver, 'To automatyczna odpowiedź wersji demo. W pełnej aplikacji odpisze tu druga osoba.', sender.id), 0);
    }, 1200);
  }
}

const createDemoSocket = (): AppSocket => {
  const own: [string, Listener][] = [];
  const socket = {
    active: true,
    on(event: string, listener: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
      own.push([event, listener]);
      if (event === 'connect') setTimeout(listener, 0);
      return socket;
    },
    off(event: string, listener: Listener) {
      listeners.get(event)?.delete(listener);
      return socket;
    },
    emit(event: string, payload?: unknown) {
      if (event === 'get_online_users' || event === 'identify') deliver('online_users_list', db.users.map((u) => u.id).filter(isOnline));
      if (event === 'send_message') sendMessage(payload as { content: string; receiverId?: string });
      return true;
    },
    connect: () => socket,
    close() {
      own.forEach(([event, listener]) => socket.off(event, listener));
      return socket;
    },
  };
  return socket as unknown as AppSocket;
};

// ------------------------------------------------------------------------------
// Uprawnienia: te same reguły co w server/src/services
// ------------------------------------------------------------------------------
const RANK: Record<string, number> = { root: 3, admin: 2, moderator: 1, user: 0 };
const isAdmin = (user: Profile) => RANK[user.role] >= 2;
const isPrivileged = (user: Profile) => RANK[user.role] >= 1;
const isMember = (userId: string, teamId?: string | null) =>
  db.members.some((m) => m.team_id === teamId && m.user_id === userId && m.status === 'accepted');

const find = <T extends { id: string }>(rows: T[], id: string, message: string): T => {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new HttpError(404, message);
  return row;
};

const requireTeam = (user: Profile, id: string) => {
  const team = find(db.teams, id, 'Nie znaleziono zespołu.');
  if (isAdmin(user) || team.owner_id === user.id || isMember(user.id, id)) return team;
  throw new HttpError(403, 'Brak dostępu do zespołu.');
};

const canSeeProject = (user: Profile, project: Project) =>
  isAdmin(user) || project.owner_id === user.id || isMember(user.id, project.team_id);

const requireProject = (user: Profile, id: string) => {
  const project = find(db.projects, id, 'Projekt nie istnieje.');
  if (!canSeeProject(user, project)) throw new HttpError(403, 'Brak dostępu do projektu.');
  return project;
};

const requireTask = (user: Profile, id: string) => {
  const task = find(db.tasks, id, 'Zadanie nie istnieje.');
  return { task, project: requireProject(user, task.project_id) };
};

const requireAssignable = (project: Project, assignee: unknown) => {
  if (!assignee || assignee === project.owner_id || isMember(String(assignee), project.team_id)) return;
  throw new HttpError(400, 'Zadanie można przypisać tylko członkowi zespołu projektu.');
};

const requireApprover = (user: Profile, taskId: string) => {
  if (!isPrivileged(user)) throw new HttpError(403, 'Brak uprawnień do zatwierdzania.');
  const { task, project } = requireTask(user, taskId);
  if (user.role === 'moderator' && !isMember(user.id, project.team_id)) {
    throw new HttpError(403, 'Moderator może zatwierdzać tylko w swoim zespole.');
  }
  return task;
};

/** Admin nie rusza zasobów innego admina ani roota. */
const requireLowerOwner = (user: Profile, ownerId: string, resource: string) => {
  if (ownerId !== user.id && RANK[findUser(ownerId)?.role ?? 'user'] >= RANK.admin && user.role !== 'root') {
    throw new HttpError(403, `Nie możesz zmieniać ${resource} administratora.`);
  }
};

const log = (user: Profile, action: string, target_id: string | null = null) =>
  db.activities.push({ ...newRow(), user_id: user.id, action, target_id });

const removeProjects = (ids: string[]) => {
  const taskIds = db.tasks.filter((t) => ids.includes(t.project_id)).map((t) => t.id);
  db.comments = db.comments.filter((c) => !taskIds.includes(c.task_id));
  db.tasks = db.tasks.filter((t) => !ids.includes(t.project_id));
  db.projects = db.projects.filter((p) => !ids.includes(p.id));
};

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new HttpError(400, 'Nie udało się odczytać pliku.'));
    reader.readAsDataURL(file);
  });

// ------------------------------------------------------------------------------
// Trasy
// ------------------------------------------------------------------------------
interface Request {
  user: Profile;
  json: Record<string, unknown>;
  form: FormData | null;
  id: string;
  subId: string;
}

const pick = (json: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(Object.entries(json).filter(([key]) => keys.includes(key)));

const TASK_FIELDS = ['title', 'description', 'status', 'priority', 'deadline', 'assigned_to', 'pending_assignee'];

const routes: [method: string, path: RegExp, handler: (req: Request) => unknown][] = [
  ['GET', /^\/projects$/, ({ user }) => newestFirst(db.projects.filter((project) => canSeeProject(user, project)))],
  ['POST', /^\/projects$/, ({ user, json }) => {
    if (text(json.name).length < 3) throw new HttpError(400, 'Nazwa projektu musi mieć min. 3 znaki');
    if (json.team_id) requireTeam(user, String(json.team_id));
    const project: Project = {
      ...newRow(), name: text(json.name), description: text(json.description),
      owner_id: user.id, team_id: json.team_id ? String(json.team_id) : null,
    };
    db.projects.push(project);
    log(user, `utworzył projekt: ${project.name}`, project.id);
    notify('Projekt', `Utworzono projekt: ${project.name}`);
    return project;
  }],
  ['GET', /^\/projects\/([^/]+)$/, ({ user, id }) => requireProject(user, id)],
  ['PATCH', /^\/projects\/([^/]+)$/, ({ user, id, json }) => {
    const project = requireProject(user, id);
    if (json.name !== undefined && text(json.name).length < 3) throw new HttpError(400, 'Nazwa projektu musi mieć min. 3 znaki');
    if (!isPrivileged(user) && project.owner_id !== user.id) throw new HttpError(403, 'Brak uprawnień do edycji projektu.');
    if (json.team_id) requireTeam(user, String(json.team_id));
    requireLowerOwner(user, project.owner_id, 'projektów');
    return Object.assign(project, pick(json, ['name', 'description', 'team_id']));
  }],
  ['DELETE', /^\/projects\/([^/]+)$/, ({ user, id }) => {
    const project = requireProject(user, id);
    if (!isPrivileged(user)) throw new HttpError(403, 'Brak uprawnień do usunięcia projektu.');
    requireLowerOwner(user, project.owner_id, 'projektów');
    removeProjects([id]);
    log(user, `usunął projekt: ${project.name}`);
    return {};
  }],

  ['GET', /^\/projects\/([^/]+)\/tasks$/, ({ user, id }) => {
    requireProject(user, id);
    return db.tasks.filter((task) => task.project_id === id);
  }],
  ['POST', /^\/projects\/([^/]+)\/tasks$/, ({ user, id, json }) => {
    const project = requireProject(user, id);
    if (!text(json.title)) throw new HttpError(400, 'Tytuł jest wymagany');
    requireAssignable(project, json.assigned_to);
    const task = {
      ...newRow(), status: 'todo', priority: 'medium', ...pick(json, TASK_FIELDS),
      project_id: id, assigned_to_name: nameOf(json.assigned_to as string), is_approved: isPrivileged(user),
    } as Task;
    db.tasks.push(task);
    if (project.team_id) notify('Zadanie', `Nowe zadanie w projekcie: ${project.name}`);
    return task;
  }],
  ['PATCH', /^\/tasks\/([^/]+)(?:\/status)?$/, ({ user, id, json }) => {
    const { task, project } = requireTask(user, id);
    const changes = pick(json, TASK_FIELDS) as Partial<Task>;
    requireAssignable(project, changes.assigned_to);
    if (changes.status !== undefined && task.is_approved === false && !isPrivileged(user)) {
      throw new HttpError(403, 'Zadanie czeka na zatwierdzenie.');
    }
    if (changes.assigned_to !== undefined) {
      const target = isPrivileged(user) ? 'assigned_to' : 'pending_assignee';
      Object.assign(changes, { assigned_to: task.assigned_to, [target]: changes.assigned_to, [`${target}_name`]: nameOf(changes.assigned_to) });
    }
    return Object.assign(task, changes);
  }],
  ['DELETE', /^\/tasks\/([^/]+)$/, ({ user, id }) => {
    const { project } = requireTask(user, id);
    if (!isPrivileged(user) && project.owner_id !== user.id) {
      throw new HttpError(403, 'Zadanie może usunąć moderator, admin albo właściciel projektu.');
    }
    db.tasks = db.tasks.filter((task) => task.id !== id);
    db.comments = db.comments.filter((comment) => comment.task_id !== id);
    return {};
  }],
  ['POST', /^\/tasks\/([^/]+)\/approve$/, ({ user, id }) => Object.assign(requireApprover(user, id), { is_approved: true })],
  ['POST', /^\/tasks\/([^/]+)\/approve-reassignment$/, ({ user, id }) => {
    const task = requireApprover(user, id);
    if (!task.pending_assignee) throw new HttpError(400, 'Brak oczekującej zmiany osoby.');
    return Object.assign(task, {
      assigned_to: task.pending_assignee, assigned_to_name: nameOf(task.pending_assignee),
      pending_assignee: null, pending_assignee_name: null,
    });
  }],
  ['GET', /^\/tasks\/([^/]+)\/comments$/, ({ user, id }) => {
    requireTask(user, id);
    return db.comments.filter((c) => c.task_id === id).map((c) => ({ ...c, profiles: findUser(c.user_id) ?? null }));
  }],
  ['POST', /^\/tasks\/([^/]+)\/comments$/, ({ user, id, json }) => {
    const { project } = requireTask(user, id);
    if (!text(json.content)) throw new HttpError(400, 'Treść jest wymagana');
    const comment = { ...newRow(), task_id: id, user_id: user.id, content: text(json.content) };
    db.comments.push(comment);
    log(user, 'skomentował zadanie', id);
    if (project.team_id) notify('Komentarz', 'Dodano nowy komentarz do zadania.');
    return comment;
  }],

  ['GET', /^\/teams$/, ({ user }) =>
    db.teams.filter((team) => isAdmin(user) || isMember(user.id, team.id)).sort((a, b) => a.name.localeCompare(b.name, 'pl'))],
  ['POST', /^\/teams$/, ({ user, json }) => {
    if (text(json.name).length < 2) throw new HttpError(400, 'Nazwa zespołu jest wymagana');
    const team: Team = { ...newRow(), name: text(json.name), owner_id: user.id };
    db.teams.push(team);
    db.members.push({ team_id: team.id, user_id: user.id, status: 'accepted' });
    log(user, `stworzył zespół: ${team.name}`, team.id);
    return team;
  }],
  ['GET', /^\/teams\/invitations$/, ({ user }) =>
    db.members.filter((m) => m.user_id === user.id && m.status === 'pending')
      .map((m) => ({ team_id: m.team_id, teams: db.teams.find((team) => team.id === m.team_id) }))],
  ['POST', /^\/teams\/invitations\/([^/]+)\/accept$/, ({ user, id }) => {
    const membership = db.members.find((m) => m.team_id === id && m.user_id === user.id && m.status === 'pending');
    if (!membership) throw new HttpError(404, 'Nie masz oczekującego zaproszenia do tego zespołu.');
    membership.status = 'accepted';
    log(user, 'zaakceptował zaproszenie do zespołu', id);
    return {};
  }],
  ['GET', /^\/teams\/([^/]+)\/members$/, ({ user, id }) => {
    requireTeam(user, id);
    return db.members.filter((m) => m.team_id === id).map(({ user_id, status }) => {
      const profile = findUser(user_id);
      return { user_id, status, role_in_team: profile?.role, profiles: profile };
    });
  }],
  ['POST', /^\/teams\/([^/]+)\/invite$/, ({ user, id, json }) => {
    const team = requireTeam(user, id);
    if (!isPrivileged(user) && team.owner_id !== user.id) throw new HttpError(403, 'Brak uprawnień do zapraszania członków.');
    const target = db.users.find((u) => u.email === text(json.email));
    if (!target) throw new HttpError(404, 'Nie znaleziono użytkownika o podanym adresie email.');
    const existing = db.members.find((m) => m.team_id === id && m.user_id === target.id);
    if (existing) {
      throw new HttpError(400, existing.status === 'pending' ? 'Użytkownik ma już oczekujące zaproszenie.' : 'Użytkownik jest już członkiem tego zespołu.');
    }
    // Osobę o niższej roli można dodać od razu, pozostałe dostają zaproszenie
    const status = RANK[user.role] > RANK[target.role] ? 'accepted' : 'pending';
    const member = { team_id: id, user_id: target.id, status } as const;
    db.members.push(member);
    log(user, `zaprosił/dodał użytkownika ${target.email} do zespołu`, id);
    return { member };
  }],
  ['DELETE', /^\/teams\/([^/]+)$/, ({ user, id }) => {
    const team = requireTeam(user, id);
    if (!isPrivileged(user)) throw new HttpError(403, 'Brak uprawnień do usuwania zespołu.');
    if (user.role === 'moderator' && team.owner_id !== user.id) throw new HttpError(403, 'Moderator może usuwać tylko swoje zespoły.');
    requireLowerOwner(user, team.owner_id, 'zespołów');
    // W bazie usunięcie zespołu odpina od niego projekty (on delete set null)
    db.projects.filter((p) => p.team_id === id).forEach((p) => { p.team_id = null; });
    db.members = db.members.filter((m) => m.team_id !== id);
    db.teams = db.teams.filter((t) => t.id !== id);
    log(user, `usunął zespół: ${team.name}`);
    return {};
  }],
  ['DELETE', /^\/teams\/([^/]+)\/members\/([^/]+)$/, ({ user, id, subId }) => {
    const team = requireTeam(user, id);
    const targetRank = RANK[find(db.users, subId, 'Użytkownik nie istnieje.').role];
    if (subId !== user.id) {
      if (!isPrivileged(user)) throw new HttpError(403, 'Brak uprawnień.');
      if (user.role === 'moderator' && team.owner_id !== user.id) throw new HttpError(403, 'Tylko właściciel zespołu może usuwać członków.');
      if (targetRank >= RANK.admin && user.role !== 'root') throw new HttpError(403, 'Nie możesz usunąć administratora.');
    }
    db.members = db.members.filter((m) => m.team_id !== id || m.user_id !== subId);
    log(user, `usunął użytkownika ${nameOf(subId)} z zespołu ${team.name}`);
    return {};
  }],

  ['GET', /^\/users$/, ({ user }) => {
    if (!isAdmin(user)) throw new HttpError(403, 'Brak uprawnień.');
    return db.users;
  }],
  ['GET', /^\/users\/public$/, () => db.users],
  ['PATCH', /^\/users\/([^/]+)\/role$/, ({ user, id, json }) => {
    if (!isAdmin(user)) throw new HttpError(403, 'Brak uprawnień.');
    if (user.id === id) throw new HttpError(400, 'Nie możesz zmienić własnej roli.');
    const target = find(db.users, id, 'Użytkownik nie istnieje.');
    const highest = Math.max(RANK[target.role], RANK[String(json.role)] ?? Infinity);
    if (user.role === 'admin' && highest >= RANK.admin) throw new HttpError(403, 'Admin może zmieniać tylko role user i moderator.');
    target.role = String(json.role);
    return target;
  }],
  ['DELETE', /^\/users\/me$/, ({ user }) => {
    removeProjects(db.projects.filter((p) => p.owner_id === user.id).map((p) => p.id));
    db.teams = db.teams.filter((t) => t.owner_id !== user.id);
    db.members = db.members.filter((m) => m.user_id !== user.id && db.teams.some((t) => t.id === m.team_id));
    db.projects.filter((p) => !db.teams.some((t) => t.id === p.team_id)).forEach((p) => { p.team_id = null; });
    db.comments = db.comments.filter((c) => c.user_id !== user.id);
    db.messages = db.messages.filter((m) => m.sender_id !== user.id && m.receiver_id !== user.id);
    db.users = db.users.filter((u) => u.id !== user.id);
    return {};
  }],

  ['GET', /^\/activity$/, ({ user }) => {
    if (!isPrivileged(user)) throw new HttpError(403, 'Brak uprawnień.');
    return newestFirst(db.activities).slice(0, 50).map((a) => ({ ...a, profiles: findUser(a.user_id) ?? { email: 'System' } }));
  }],
  ['GET', /^\/messages\/global$/, () => db.messages.filter((m) => !m.receiver_id)],
  ['GET', /^\/messages\/private\/([^/]+)$/, ({ user, id }) =>
    db.messages.filter((m) => (m.sender_id === user.id && m.receiver_id === id) || (m.sender_id === id && m.receiver_id === user.id))],

  ['POST', /^\/upload$/, async ({ form }) => {
    const file = form?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Brak pliku w żądaniu');
    if (!/\.(jpe?g|png|gif|webp|pdf|txt|md|csv|zip|docx?|xlsx?|pptx?)$/i.test(file.name)) throw new HttpError(400, 'Niedozwolony typ pliku.');
    if (file.size > MAX_FILE_SIZE) throw new HttpError(400, 'W wersji demo plik może mieć najwyżej 1 MB.');
    return { path: file.name, url: await readAsDataUrl(file) };
  }],
];

async function respond(config: InternalAxiosRequestConfig): Promise<unknown> {
  const method = (config.method ?? 'get').toUpperCase();
  const path = config.url ?? '';
  const user = currentUser();
  if (!user) throw new HttpError(401, 'Brak autoryzacji.');

  for (const [routeMethod, pattern, handler] of routes) {
    const match = method === routeMethod && path.match(pattern);
    if (match) {
      return handler({
        user,
        json: typeof config.data === 'string' ? JSON.parse(config.data) : {},
        form: config.data instanceof FormData ? config.data : null,
        id: match[1],
        subId: match[2],
      });
    }
  }
  throw new HttpError(404, 'Ta funkcja nie jest dostępna w wersji demo.');
}

const adapter: AxiosAdapter = async (config) => {
  const response = (status: number, data: unknown): AxiosResponse => ({ status, statusText: '', data, headers: new AxiosHeaders(), config });
  try {
    const result = await respond(config);
    if (config.method !== 'get') save();
    // Kopia, żeby React nie dostał obiektów, które demo później modyfikuje
    return response(200, structuredClone(result));
  } catch (error) {
    const message = (error as Error).message;
    const status = error instanceof HttpError ? error.status : 500;
    throw new AxiosError(message, AxiosError.ERR_BAD_REQUEST, config, null, response(status, { error: message }));
  }
};

export function installDemoServer() {
  api.defaults.adapter = adapter;
  setSupabaseClient(demoSupabase as unknown as SupabaseClient);
  setSocketFactory(createDemoSocket);

  showDemoBanner('https://github.com/TechniKsawery/mini-jira-team-management', () => {
    [STORAGE_KEY, SESSION_KEY].forEach((key) => localStorage.removeItem(key));
    db = createDemoDb();
    window.location.reload();
  });
}
