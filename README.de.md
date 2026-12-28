# Mini Jira SaaS

🇬🇧 [English](README.md) · 🇵🇱 [Polski](README.pl.md) · 🇩🇪 Deutsch

[![CI](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml)

> ▶️ **[Live-Demo öffnen](https://techniksawery.github.io/mini-jira-team-management/)**
>
> Wähle auf der Anmeldeseite ein Demokonto. Die Demo läuft ohne Server: Eine Nachbildung im Browser ersetzt Supabase, die API-Regeln und den Live-Chat. Die Oberfläche ist auf Polnisch.

![Aufgabenboard](docs/demo.png)

Eine Kanban-Plattform für die Aufgabenverwaltung im Team mit Live-Chat, Rollen und Aktivitätsverlauf. Entstanden als Bewerbungsprojekt (Stufe 4).

## Funktionen

- **Boards:** Projekte und Aufgaben mit Priorität, Frist und zuständiger Person
- **Freigaben:** Vorschläge normaler Benutzer warten auf einen Moderator
- **Teams:** Teams anlegen, Mitglieder einladen, Teamrollen
- **Live-Chat:** allgemeiner Kanal und private Nachrichten mit Online-Status
- **Anhänge und Kommentare** zu jeder Aufgabe
- **Dashboard:** Diagramme zum Status von Aufgaben und Projekten
- **Aktivitätsverlauf** der Benutzer
- **Dunkles Design** und Ansicht für Smartphones

## Technologien

| Schicht | Technologien |
|---|---|
| Frontend | React, TypeScript, Vite, Recharts, Lucide Icons |
| Backend | Node.js, Express, TypeScript, Socket.IO, Multer, Zod |
| Datenbank | Supabase (PostgreSQL) mit Row Level Security |
| Infrastruktur | Docker Compose, GitHub Actions |

## Architektur

Das Backend ist in Schichten mit jeweils einer Aufgabe gegliedert:

```text
server/src/
├── routes/          REST-Endpunkte
├── middlewares/     JWT-Autorisierung, Rollen, Validierung
├── validators/      Zod-Schemas
├── controllers/     Verarbeitung der HTTP-Anfragen
├── services/        Geschäftslogik und Zugriffsregeln
├── repositories/    Datenbankabfragen
└── socketHandlers/  Live-Chat (WebSocket)

client/src/
├── pages/           Ansichten der Anwendung
├── components/      Chat und Navigationsleiste
├── context/ hooks/  angemeldeter Benutzer und Socket-Verbindung
├── services/        API-Client (Axios)
└── demo/            Nachbildung von Supabase und API für die Demo
```

## Starten

**Docker:** `.env.example` nach `.env` kopieren, die Supabase-Schlüssel eintragen, `docker compose up --build` ausführen und `http://localhost` öffnen.

**Lokal:**

1. `server/.env.example` nach `server/.env` und `client/.env.example` nach `client/.env.local` kopieren und die Supabase-Schlüssel eintragen. Ohne alle drei startet der Server nicht.
2. `npm install` und danach `npm run dev` ausführen.
3. `http://localhost:5173` öffnen.

**Ohne Supabase (Demo):** `VITE_DEMO=true npm run dev -w client`.

### Datenbank

[`setup_final.sql`](setup_final.sql) im SQL-Editor von Supabase ausführen. Das Skript legt die Tabellen, den Dateispeicher und die RLS-Richtlinien an. Es kann erneut ausgeführt werden: Die Daten bleiben erhalten, die Richtlinien werden neu gesetzt.

Die höchste Rolle wird nur im SQL-Editor vergeben, nachdem sich die Person registriert hat:

```sql
update profiles set role = 'root' where email = 'deine@email.com';
```

## Tests

```bash
npx playwright install chromium   # einmalig
npm run test:e2e
```

Playwright klickt sich durch die Demo und prüft Rollenrechte, Freigaben, Anhänge, Chat und die Smartphone-Ansicht. Die CI führt die Tests bei jeder Änderung aus.

## Autor

Ksawery Bloch, [@TechniKsawery](https://github.com/TechniKsawery)
