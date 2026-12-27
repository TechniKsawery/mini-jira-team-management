import { isAxiosError } from 'axios';

/** Komunikat błędu odesłany przez nasz serwer (`{ error }`). */
export const serverError = (err: unknown): string | undefined =>
  isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;

export const httpStatus = (err: unknown): number | undefined =>
  isAxiosError(err) ? err.response?.status : undefined;

export const errorText = (err: unknown): string | undefined =>
  (err as { message?: string } | null | undefined)?.message;
