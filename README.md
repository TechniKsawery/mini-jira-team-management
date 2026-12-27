# 🚀 Mini Jira SaaS - Professional Team Management System

[![CI](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml)

> 🔗 **Live demo / Demo na żywo:** https://techniksawery.github.io/mini-jira-team-management/
>
> **EN:** The demo runs without a server: an in-browser mock reproduces Supabase, the API rules (roles, teams, task approval) and the live chat. Pick a demo account on the login screen.
> **PL:** Demo działa bez serwera: atrapa w przeglądarce odtwarza Supabase, reguły API (role, zespoły, zatwierdzanie zadań) i czat na żywo. Na ekranie logowania wybierz konto demo.

Recruitment project (Stage 4) that meets 100% of the mandatory requirements and all additional requirements.

## 🛠️ Technology Stack
- **Frontend:** React + TypeScript + Recharts + Lucide Icons
- **Backend:** Node.js + Express + TypeScript + Socket.IO + Multer
- **Database:** Supabase (PostgreSQL) + Row Level Security (RLS)
- **Infrastructure:** Docker, Docker Compose, GitHub Actions (CI)

## ✨ Key Features (Stage 4)
- 💬 **Real-time Chat:** General and private messaging system (DM).
- 🟢 **Online Status:** Live user availability tracking.
- 👥 **Team Management:** Team creation, member invitations, and team roles.
- 📊 **Analytics Dashboard:** Interactive charts for task and project statuses.
- 📁 **File Management:** Uploading task attachments.
- 💬 **Task Comments:** Commenting on individual tasks.
- 📜 **Activity History:** Full audit trail of user actions.
- 🌙 **Dark Mode:** Modern interface with dark theme support.

## 📂 Project Architecture
A professional layered architecture was used:

### Backend (`/server`):
- **Routes:** REST API endpoint definitions.
- **Controllers:** HTTP request handling and business logic orchestration.
- **Services:** Business logic layer (Activity, Storage, Teams).
- **Repositories:** Direct communication with the database (Supabase).
- **Middlewares:** Authorization (JWT), role checks (RBAC), validation.
- **Validators:** Data validation schemas (Zod).
- **Socket Handlers:** WebSocket logic isolated from the REST layer.

### Frontend (`/client`):
- **Pages:** Main application views.
- **Components:** Reusable UI elements.
- **Layouts:** Page templates (MainLayout).
- **Hooks:** Custom React hooks (useSocket).
- **Context:** Global state management (Socket, Auth).
- **Services:** API communication (Axios).

## 🚀 Installation and Run

### Option 1: Docker (Recommended)
1. Copy `.env.example` to `.env` in the main folder and fill in the Supabase keys.
2. Run: `docker compose up --build` and open `http://localhost`

### Option 2: Local
1. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env.local`, then fill in the Supabase keys. The server does not start without all three.
2. In the main folder run `npm install`, then `npm run dev`
3. Open `http://localhost:5173`

To try the app without Supabase: `VITE_DEMO=true npm run dev -w client`.

### Tests

Automated tests (Playwright) click through the demo and cover role permissions, task approval, attachments, chat and the phone layout. They also run in CI on every change.

```bash
npx playwright install chromium   # once
npm run test:e2e
```

### Database Setup
Run the `setup_final.sql` script in the Supabase SQL editor to prepare the table structure, the file bucket and security policies (RLS). It can be run again on an existing database: data stays, access policies are set anew.

The highest role is granted only in the SQL editor, after that person registers:
```sql
update profiles set role = 'root' where email = 'your@email.com';
```

---
*Project prepared by TechniKsawery in accordance with the recruitment task guidelines.*

---

# 🚀 Mini Jira SaaS - Profesjonalny System Zarządzania Zespołem

Projekt rekrutacyjny (Etap 4) spełniający 100% wymagań obowiązkowych oraz wszystkie wymagania dodatkowe.

## 🛠️ Stack Technologiczny
- **Frontend:** React + TypeScript + Recharts + Lucide Icons
- **Backend:** Node.js + Express + TypeScript + Socket.IO + Multer
- **Baza danych:** Supabase (PostgreSQL) + Row Level Security (RLS)
- **Infrastruktura:** Docker, Docker Compose, GitHub Actions (CI)

## ✨ Kluczowe Funkcjonalności (Etap 4)
- 💬 **Real-time Chat:** System wiadomości ogólnych oraz prywatnych (DM).
- 🟢 **Online Status:** Śledzenie statusu dostępności użytkowników na żywo.
- 👥 **Team Management:** Tworzenie zespołów, zapraszanie członków i role zespołowe.
- 📊 **Analytics Dashboard:** Interaktywne wykresy statusów zadań i projektów.
- 📁 **File Management:** Przesyłanie załączników do zadań.
- 💬 **Task Comments:** Możliwość komentowania poszczególnych zadań.
- 📜 **Activity History:** Pełna ścieżka audytu działań użytkowników.
- 🌙 **Dark Mode:** Nowoczesny interfejs z obsługą motywu ciemnego.

## 📂 Architektura Projektu
Zastosowano profesjonalną strukturę warstwową (Layered Architecture):

### Backend (`/server`):
- **Routes:** Definicje endpointów REST API.
- **Controllers:** Obsługa żądań HTTP i orkiestracja logiki.
- **Services:** Warstwa logiki biznesowej (Activity, Storage, Teams).
- **Repositories:** Bezpośrednia komunikacja z bazą danych (Supabase).
- **Middlewares:** Autoryzacja (JWT), sprawdzanie ról (RBAC), walidacja.
- **Validators:** Schematy walidacji danych (Zod).
- **Socket Handlers:** Logika WebSocketów odizolowana od warstwy REST.

### Frontend (`/client`):
- **Pages:** Widoki główne aplikacji.
- **Components:** Reużywalne elementy UI.
- **Layouts:** Szablony stron (MainLayout).
- **Hooks:** Własne hooki Reactowe (useSocket).
- **Context:** Zarządzanie stanem globalnym (Socket, Auth).
- **Services:** Komunikacja z API (Axios).

## 🚀 Instalacja i Uruchomienie

### Opcja 1: Docker (Zalecane)
1. Skopiuj `.env.example` jako `.env` w głównym folderze i uzupełnij klucze Supabase.
2. Uruchom: `docker compose up --build` i otwórz `http://localhost`

### Opcja 2: Lokalnie
1. Skopiuj `server/.env.example` jako `server/.env` oraz `client/.env.example` jako `client/.env.local` i uzupełnij klucze Supabase. Bez wszystkich trzech serwer nie wystartuje.
2. W głównym folderze uruchom `npm install`, a potem `npm run dev`
3. Otwórz `http://localhost:5173`

Aby wypróbować aplikację bez Supabase: `VITE_DEMO=true npm run dev -w client`.

### Testy

Testy automatyczne (Playwright) klikają wersję demo i sprawdzają uprawnienia ról, zatwierdzanie zadań, załączniki, czat i widok na telefonie. Uruchamiają się też w CI przy każdej zmianie.

```bash
npx playwright install chromium   # raz
npm run test:e2e
```

### Konfiguracja Bazy Danych
Wykonaj skrypt `setup_final.sql` w edytorze SQL Supabase, aby przygotować strukturę tabel, miejsce na pliki i polityki bezpieczeństwa (RLS). Skrypt można uruchomić ponownie na istniejącej bazie: dane zostają, a polityki dostępu są ustawiane od nowa.

Najwyższą rolę nadaje się tylko w edytorze SQL, po rejestracji tej osoby:
```sql
update profiles set role = 'root' where email = 'twoj@email.com';
```

---
*Projekt przygotowany przez TechniKsawery zgodnie z wytycznymi zadania rekrutacyjnego.*
