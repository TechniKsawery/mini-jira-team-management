import type { Message, Profile, Project, Task, Team } from '../types';

export interface DemoDb {
  users: Profile[];
  teams: Team[];
  members: { team_id: string; user_id: string; status: 'accepted' | 'pending' }[];
  projects: Project[];
  tasks: Task[];
  comments: { id: string; task_id: string; user_id: string; content: string; created_at: string }[];
  messages: Message[];
  activities: { id: string; user_id: string; action: string; target_id: string | null; created_at: string }[];
}

export const DEMO_PASSWORD = 'demo123';
export const DEMO_ACCOUNTS = [
  { email: 'admin@demo.pl', label: 'Admin', hint: 'widzi wszystkie projekty i zarządza rolami' },
  { email: 'moderator@demo.pl', label: 'Moderator', hint: 'zatwierdza zadania i zmiany osób' },
  { email: 'user@demo.pl', label: 'Użytkownik', hint: 'ma zaproszenie do zespołu, zadania czekają na zgodę' },
];

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
const day = (offset: number) => new Date(Date.now() + offset * 24 * HOUR).toISOString().slice(0, 10);

export function createDemoDb(): DemoDb {
  const users: Profile[] = [
    { id: 'u-admin', email: 'admin@demo.pl', full_name: 'Anna Administrator', role: 'admin' },
    { id: 'u-mod', email: 'moderator@demo.pl', full_name: 'Marek Moderator', role: 'moderator' },
    { id: 'u-user', email: 'user@demo.pl', full_name: 'Ula Użytkownik', role: 'user' },
    { id: 'u-ola', email: 'ola.projektant@demo.pl', full_name: 'Ola Projektant', role: 'user' },
    { id: 'u-tomek', email: 'tomek.tester@demo.pl', full_name: 'Tomek Tester', role: 'user' },
  ];
  const nameOf = (id: string) => users.find((user) => user.id === id)?.full_name ?? null;

  let taskNumber = 0;
  const task = (
    project_id: string, title: string, description: string, status: Task['status'],
    priority: Task['priority'], assigned_to: string, deadlineIn: number | null, extra: Partial<Task> = {},
  ): Task => ({
    id: `t-${++taskNumber}`, project_id, title, description, status, priority,
    assigned_to, assigned_to_name: nameOf(assigned_to), pending_assignee: null, pending_assignee_name: null,
    is_approved: true, deadline: deadlineIn === null ? null : day(deadlineIn), created_at: ago(200 - taskNumber * 6), ...extra,
  });

  return {
    users,
    teams: [
      { id: 'team-web', name: 'Zespół Web', owner_id: 'u-mod', created_at: ago(900) },
      { id: 'team-mobile', name: 'Zespół Mobile', owner_id: 'u-admin', created_at: ago(500) },
    ],
    members: [
      { team_id: 'team-web', user_id: 'u-mod', status: 'accepted' },
      { team_id: 'team-web', user_id: 'u-user', status: 'accepted' },
      { team_id: 'team-web', user_id: 'u-ola', status: 'accepted' },
      { team_id: 'team-mobile', user_id: 'u-admin', status: 'accepted' },
      { team_id: 'team-mobile', user_id: 'u-tomek', status: 'accepted' },
      { team_id: 'team-mobile', user_id: 'u-user', status: 'pending' },
    ],
    projects: [
      { id: 'p-shop', name: 'Nowy sklep internetowy', description: 'Przebudowa sklepu: koszyk, płatności i wyszukiwarka.', owner_id: 'u-mod', team_id: 'team-web', created_at: ago(400) },
      { id: 'p-app', name: 'Aplikacja mobilna', description: 'Pierwsze wydanie aplikacji na Androida i iOS.', owner_id: 'u-admin', team_id: 'team-mobile', created_at: ago(300) },
      { id: 'p-notes', name: 'Moje notatki', description: 'Prywatny projekt bez zespołu.', owner_id: 'u-user', team_id: null, created_at: ago(120) },
    ],
    tasks: [
      task('p-shop', 'Makieta koszyka', 'Widok na telefon i komputer.', 'done', 'medium', 'u-ola', -4),
      task('p-shop', 'Integracja płatności', 'Płatność kartą i BLIK, obsługa błędów.', 'in_progress', 'high', 'u-mod', 5),
      task('p-shop', 'Wyszukiwarka produktów', 'Podpowiedzi i filtrowanie po kategorii.', 'in_progress', 'medium', 'u-user', 9,
        { pending_assignee: 'u-ola', pending_assignee_name: nameOf('u-ola') }),
      task('p-shop', 'Regulamin i polityka prywatności', 'Teksty od działu prawnego.', 'todo', 'low', 'u-user', 14),
      task('p-shop', 'Tryb ciemny', 'Propozycja użytkownika, wymaga zgody moderatora.', 'todo', 'low', 'u-user', null, { is_approved: false }),
      task('p-app', 'Ekran logowania', 'Logowanie e-mailem oraz odzyskiwanie hasła.', 'done', 'high', 'u-tomek', -2),
      task('p-app', 'Powiadomienia push', '', 'in_progress', 'high', 'u-admin', 3),
      task('p-app', 'Testy na starszych telefonach', 'Android 10 i nowsze.', 'todo', 'medium', 'u-tomek', 11),
      task('p-notes', 'Przygotować prezentację', 'Podsumowanie sprintu na piątek.', 'todo', 'medium', 'u-user', 2),
    ],
    comments: [
      { id: 'c-1', task_id: 't-2', user_id: 'u-ola', content: 'Makieta ekranu płatności jest gotowa.', created_at: ago(30) },
      { id: 'c-2', task_id: 't-2', user_id: 'u-mod', content: 'Dzięki, podpinam dziś środowisko testowe.', created_at: ago(28) },
      { id: 'c-3', task_id: 't-3', user_id: 'u-user', content: 'Mogę oddać to zadanie Oli, zna już katalog produktów.', created_at: ago(5) },
    ],
    messages: [
      { id: 'm-1', sender_id: 'u-mod', sender_email: 'moderator@demo.pl', content: 'Cześć! Dziś o 12:00 krótkie podsumowanie sprintu.', created_at: ago(6) },
      { id: 'm-2', sender_id: 'u-ola', sender_email: 'ola.projektant@demo.pl', content: 'Będę. Pokażę nowe makiety koszyka.', created_at: ago(5.5) },
      { id: 'm-3', sender_id: 'u-tomek', sender_email: 'tomek.tester@demo.pl', receiver_id: 'u-user', content: 'Hej, przyjmiesz zaproszenie do Zespołu Mobile?', created_at: ago(3) },
    ],
    activities: [
      { id: 'a-1', user_id: 'u-mod', action: 'stworzył zespół: Zespół Web', target_id: 'team-web', created_at: ago(900) },
      { id: 'a-2', user_id: 'u-mod', action: 'utworzył projekt: Nowy sklep internetowy', target_id: 'p-shop', created_at: ago(400) },
      { id: 'a-3', user_id: 'u-admin', action: 'utworzył projekt: Aplikacja mobilna', target_id: 'p-app', created_at: ago(300) },
      { id: 'a-4', user_id: 'u-admin', action: 'zaprosił/dodał użytkownika user@demo.pl do zespołu', target_id: 'team-mobile', created_at: ago(20) },
      { id: 'a-5', user_id: 'u-user', action: 'skomentował zadanie', target_id: 't-3', created_at: ago(5) },
    ],
  };
}
