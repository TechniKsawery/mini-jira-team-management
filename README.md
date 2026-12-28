# Mini Jira SaaS

🇬🇧 English · 🇵🇱 [Polski](README.pl.md) · 🇩🇪 [Deutsch](README.de.md)

[![CI](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml)

> ▶️ **[Open the live demo](https://techniksawery.github.io/mini-jira-team-management/)**
>
> Pick a demo account on the login screen. The demo runs without a server: a mock in the browser reproduces Supabase, the API rules and the live chat. The interface is in Polish.

![Task board](docs/demo.png)

A Kanban platform for team task management with live chat, roles and an activity history. Built as a recruitment project (stage 4).

## Features

- **Boards:** projects and tasks with priority, deadline and assignee
- **Approvals:** a regular user's proposals wait for a moderator
- **Teams:** creating teams, inviting members, team roles
- **Live chat:** a general channel and private messages, with online status
- **Attachments and comments** on every task
- **Dashboard:** charts of task and project statuses
- **Activity history** of user actions
- **Dark mode** and a phone layout

## Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Recharts, Lucide Icons |
| Backend | Node.js, Express, TypeScript, Socket.IO, Multer, Zod |
| Database | Supabase (PostgreSQL) with Row Level Security |
| Infrastructure | Docker Compose, GitHub Actions |

## Architecture

The backend is split into layers, each with one responsibility:

```text
server/src/
├── routes/          REST endpoints
├── middlewares/     JWT authorisation, roles, validation
├── validators/      Zod schemas
├── controllers/     HTTP request handling
├── services/        business logic and access rules
├── repositories/    database queries
└── socketHandlers/  live chat (WebSocket)

client/src/
├── pages/           application screens
├── components/      chat and navigation bar
├── context/ hooks/  signed-in user and socket connection
├── services/        API client (Axios)
└── demo/            Supabase and API mock for the demo
```

## Running

**Docker:** copy `.env.example` to `.env`, fill in the Supabase keys, run `docker compose up --build` and open `http://localhost`.

**Locally:**

1. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env.local`, then fill in the Supabase keys. The server does not start without all three.
2. Run `npm install`, then `npm run dev`.
3. Open `http://localhost:5173`.

**Without Supabase (demo):** `VITE_DEMO=true npm run dev -w client`.

### Database

Run [`setup_final.sql`](setup_final.sql) in the Supabase SQL editor. It creates the tables, the file bucket and the RLS policies. It is safe to run again: data stays and the policies are set anew.

The highest role is granted only in the SQL editor, after that person registers:

```sql
update profiles set role = 'root' where email = 'your@email.com';
```

## Tests

```bash
npx playwright install chromium   # once
npm run test:e2e
```

Playwright clicks through the demo and checks role permissions, task approval, attachments, chat and the phone layout. CI runs the tests on every change.

## Author

Ksawery Bloch, [@TechniKsawery](https://github.com/TechniKsawery)
