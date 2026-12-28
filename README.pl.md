# Mini Jira SaaS

🇬🇧 [English](README.md) · 🇵🇱 Polski · 🇩🇪 [Deutsch](README.de.md)

[![CI](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml/badge.svg)](https://github.com/TechniKsawery/mini-jira-team-management/actions/workflows/ci.yml)

> ▶️ **[Otwórz demo na żywo](https://techniksawery.github.io/mini-jira-team-management/)**
>
> Na ekranie logowania wybierz konto demo. Demo działa bez serwera: atrapa w przeglądarce odtwarza Supabase, reguły API i czat na żywo.

![Tablica zadań](docs/demo.png)

Platforma Kanban do zarządzania zadaniami zespołu, z czatem na żywo, rolami i historią aktywności. Powstała jako projekt rekrutacyjny (etap 4).

## Funkcje

- **Tablice:** projekty i zadania z priorytetem, terminem i osobą przypisaną
- **Zatwierdzanie:** propozycje zwykłego użytkownika czekają na moderatora
- **Zespoły:** tworzenie zespołów, zapraszanie członków, role w zespole
- **Czat na żywo:** kanał ogólny i wiadomości prywatne, ze statusem online
- **Załączniki i komentarze** przy każdym zadaniu
- **Pulpit:** wykresy statusów zadań i projektów
- **Historia aktywności** użytkowników
- **Ciemny motyw** i widok na telefon

## Technologie

| Warstwa | Technologie |
|---|---|
| Frontend | React, TypeScript, Vite, Recharts, Lucide Icons |
| Backend | Node.js, Express, TypeScript, Socket.IO, Multer, Zod |
| Baza danych | Supabase (PostgreSQL) z Row Level Security |
| Infrastruktura | Docker Compose, GitHub Actions |

## Architektura

Backend jest podzielony na warstwy, a każda ma jedno zadanie:

```text
server/src/
├── routes/          adresy REST API
├── middlewares/     autoryzacja JWT, role, walidacja
├── validators/      schematy Zod
├── controllers/     obsługa żądań HTTP
├── services/        logika biznesowa i reguły dostępu
├── repositories/    zapytania do bazy
└── socketHandlers/  czat na żywo (WebSocket)

client/src/
├── pages/           ekrany aplikacji
├── components/      czat i pasek nawigacji
├── context/ hooks/  zalogowany użytkownik i połączenie socket
├── services/        klient API (Axios)
└── demo/            atrapa Supabase i API dla wersji demo
```

## Uruchomienie

**Docker:** skopiuj `.env.example` jako `.env`, uzupełnij klucze Supabase, uruchom `docker compose up --build` i otwórz `http://localhost`.

**Lokalnie:**

1. Skopiuj `server/.env.example` jako `server/.env` oraz `client/.env.example` jako `client/.env.local` i uzupełnij klucze Supabase. Bez wszystkich trzech serwer nie wystartuje.
2. Uruchom `npm install`, a potem `npm run dev`.
3. Otwórz `http://localhost:5173`.

**Bez Supabase (demo):** `VITE_DEMO=true npm run dev -w client`.

### Baza danych

Uruchom [`setup_final.sql`](setup_final.sql) w edytorze SQL Supabase. Skrypt tworzy tabele, miejsce na pliki i polityki RLS. Można go uruchomić ponownie: dane zostają, a polityki są ustawiane od nowa.

Najwyższą rolę nadaje się tylko w edytorze SQL, po rejestracji tej osoby:

```sql
update profiles set role = 'root' where email = 'twoj@email.com';
```

## Testy

```bash
npx playwright install chromium   # raz
npm run test:e2e
```

Playwright klika wersję demo i sprawdza uprawnienia ról, zatwierdzanie zadań, załączniki, czat i widok na telefonie. CI uruchamia testy przy każdej zmianie.

## Autor

Ksawery Bloch, [@TechniKsawery](https://github.com/TechniKsawery)
