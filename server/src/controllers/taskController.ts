import { Request, Response } from 'express';
import { TaskService } from '../services/taskService';
import { isPrivileged, isTeamMember, requireAssignable, requireProjectAccess, requireTaskAccess, Requester } from '../services/accessService';
import { HttpError, sendError } from '../utils/httpError';

const taskService = new TaskService();

// Zatwierdzać mogą root i admin, a moderator tylko w zespole, do którego należy.
const requireApprover = async (user: Requester, taskId: string) => {
  if (!isPrivileged(user.role)) throw new HttpError(403, 'Brak uprawnień do zatwierdzania.');
  const { task, project } = await requireTaskAccess(user, taskId);
  if (user.role === 'moderator') {
    if (!project.team_id) throw new HttpError(403, 'Tylko Admin może zatwierdzać w projekcie bez zespołu.');
    if (!(await isTeamMember(user.id, project.team_id))) {
      throw new HttpError(403, 'Moderator może zatwierdzać tylko w swoim zespole.');
    }
  }
  return task;
};

export class TaskController {
  // GET /api/projects/:projectId/tasks
  async getByProject(req: Request, res: Response) {
    try {
      const supabase = (req as any).supabase;
      await requireProjectAccess((req as any).user, req.params.projectId as string);
      const tasks = await taskService.getTasksByProject(supabase, req.params.projectId as string);
      res.json(tasks);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // POST /api/projects/:projectId/tasks
  async create(req: Request, res: Response) {
    try {
      const supabase = (req as any).supabase;
      const project = await requireProjectAccess((req as any).user, req.params.projectId as string);
      await requireAssignable(project, req.body.assigned_to);
      await requireAssignable(project, req.body.pending_assignee);

      // Jeśli nie jest rootem/adminem/moderatorem, zadanie wymaga zatwierdzenia
      const isApproved = isPrivileged((req as any).user.role);
      
      const taskData = { 
        ...req.body, 
        project_id: req.params.projectId,
        is_approved: isApproved
      };

      const newTask = await taskService.createNewTask(supabase, taskData);
      const io = (req as any).io;
      if (io) {
        if (project.team_id) {
          io.to(`team_${project.team_id}`).emit('receive_notification', {
            title: 'Zadanie',
            content: `Nowe zadanie w projekcie: ${project.name}`
          });
        }

        if (newTask?.assigned_to) {
          io.to(`user_${newTask.assigned_to}`).emit('receive_notification', {
            title: 'Zadanie',
            content: 'Zostales przypisany do nowego zadania.'
          });
        }
      }
      res.status(201).json(newTask);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // PATCH /api/tasks/:id
  async update(req: Request, res: Response) {
    try {
      const userRole = (req as any).user.role;
      const supabase = (req as any).supabase;
      const updateData = { ...req.body };
      const { task, project } = await requireTaskAccess((req as any).user, req.params.id as string);
      await requireAssignable(project, updateData.assigned_to);
      await requireAssignable(project, updateData.pending_assignee);

      if (updateData.status !== undefined && task.is_approved === false && !isPrivileged(userRole)) {
        throw new HttpError(403, 'Zadanie czeka na zatwierdzenie.');
      }

      // Jeśli użytkownik zmienia osobę przypisaną a nie jest adminem/modem
      if (updateData.assigned_to !== undefined && !isPrivileged(userRole)) {
        // Przenosimy to do pola "pending", żeby admin musiał zaakceptować
        updateData.pending_assignee = updateData.assigned_to;
        delete updateData.assigned_to;
      }
      
      const updated = await taskService.updateTask(supabase, req.params.id as string, updateData);
      res.json(updated);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // POST /api/tasks/:id/approve
  async approve(req: Request, res: Response) {
    try {
      const supabase = (req as any).supabase;
      await requireApprover((req as any).user, req.params.id as string);

      const updated = await taskService.updateTask(supabase, req.params.id as string, { is_approved: true });
      res.json(updated);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // POST /api/tasks/:id/approve-reassignment
  async approveReassignment(req: Request, res: Response) {
    try {
      const supabase = (req as any).supabase;
      const task = await requireApprover((req as any).user, req.params.id as string);
      if (!task.pending_assignee) throw new HttpError(400, 'Brak oczekującej zmiany osoby.');

      const updated = await taskService.updateTask(supabase, req.params.id as string, {
        assigned_to: task.pending_assignee,
        pending_assignee: null
      });
      res.json(updated);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // DELETE /api/tasks/:id
  async delete(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const supabase = (req as any).supabase;
      const { project } = await requireTaskAccess(user, req.params.id as string);
      if (!isPrivileged(user.role) && project.owner_id !== user.id) {
        throw new HttpError(403, 'Zadanie może usunąć moderator, admin albo właściciel projektu.');
      }
      await taskService.deleteTask(supabase, req.params.id as string);
      res.json({ message: 'Zadanie usunięte' });
    } catch (err: any) {
      sendError(res, err);
    }
  }
}
