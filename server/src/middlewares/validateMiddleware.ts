import { Request, Response, NextFunction } from 'express';
import { ZodType, z } from 'zod';

// MIDDLEWARE, KTÓRY SPRAWDZA CZY DANE W req.body ZGADZAJĄ SIĘ ZE SCHEMATEM ZOD
// Dalej przechodzą tylko pola ze schematu, więc klient nie ustawi np. is_approved albo owner_id.
export const validate = (schema: ZodType) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const result = await schema.safeParseAsync(req.body ?? {});
    if (!result.success) {
      return res.status(400).json({
        error: result.error.issues[0]?.message || 'Błąd walidacji danych',
        details: result.error.issues.map(({ path, message }) => ({ path, message }))
      });
    }
    req.body = result.data;
    next();
  };
};

const uuidSchema = z.uuid();

// Do router.param(): odrzuca identyfikatory, które nie są UUID, zanim trafią do zapytania.
export const uuidParam = (_req: Request, res: Response, next: NextFunction, value: string) => {
  if (!uuidSchema.safeParse(value).success) {
    return res.status(400).json({ error: 'Nieprawidłowy identyfikator.' });
  }
  next();
};
