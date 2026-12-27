import { z } from 'zod';

// SCHEMAT WALIDACJI DLA TWORZENIA PROJEKTU
export const projectSchema = z.object({
  name: z.string().trim().min(3, "Nazwa projektu musi mieć min. 3 znaki").max(100),
  description: z.string().max(500).nullable().optional(),
  team_id: z.uuid('Nieprawidłowy identyfikator').nullable().optional(),
});

export const projectUpdateSchema = projectSchema.partial();

// SCHEMAT DLA ZADANIA
export const taskSchema = z.object({
  title: z.string().trim().min(1, "Tytuł jest wymagany").max(200),
  description: z.string().max(10000).nullable().optional(),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Nieprawidłowa data').nullable().optional(),
  assigned_to: z.uuid('Nieprawidłowy identyfikator').nullable().optional(),
  pending_assignee: z.uuid('Nieprawidłowy identyfikator').nullable().optional(),
});

export const taskUpdateSchema = taskSchema.partial();

export const teamSchema = z.object({
  name: z.string().trim().min(2, 'Nazwa zespołu jest wymagana').max(100)
});

export const inviteSchema = z.object({
  email: z.email('Nieprawidłowy email')
});

export const commentSchema = z.object({
  content: z.string().trim().min(1, 'Treść jest wymagana').max(2000)
});
