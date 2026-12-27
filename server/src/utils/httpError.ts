import { Response } from 'express';
import { MulterError } from 'multer';

// Błąd, którego treść można bezpiecznie pokazać użytkownikowi.
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Kody PostgREST/Postgres oznaczające błędne dane od klienta, a nie awarię serwera.
const CLIENT_DB_ERRORS: Record<string, [number, string]> = {
  PGRST116: [404, 'Nie znaleziono zasobu.'],
  '22P02': [400, 'Nieprawidłowy format danych.'],
  '22007': [400, 'Nieprawidłowa data.'],
  '22008': [400, 'Nieprawidłowa data.'],
  '23503': [400, 'Powiązany zasób nie istnieje.'],
  '23505': [400, 'Taki wpis już istnieje.'],
  '23514': [400, 'Nieprawidłowa wartość pola.'],
};

// Jedno miejsce zamiany błędów na odpowiedź: szczegóły awarii zostają w logu serwera.
export const sendError = (res: Response, err: any) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooBig ? 413 : 400).json({ error: tooBig ? 'Plik jest za duży (maks. 5 MB).' : 'Nieprawidłowy plik.' });
  }
  const known = CLIENT_DB_ERRORS[err?.code];
  if (known) return res.status(known[0]).json({ error: known[1] });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Nieprawidłowy JSON.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Za duże żądanie.' });

  console.error('[API] Błąd:', err);
  return res.status(500).json({ error: 'Błąd serwera.' });
};
