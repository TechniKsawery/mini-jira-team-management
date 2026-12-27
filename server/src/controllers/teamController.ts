import { Request, Response } from 'express';
import { TeamService } from '../services/teamService';
import { ActivityService } from '../services/activityService';
import { supabaseAdmin } from '../config/supabase';
import { requireTeamAccess } from '../services/accessService';
import { sendError } from '../utils/httpError';

const teamService = new TeamService();

export class TeamController {
  // POST /api/teams
  async create(req: Request, res: Response) {
    try {
      const { name } = req.body;
      const userId = (req as any).user.id;
      const supabase = (req as any).supabase;

      const team = await teamService.createTeam(supabase, name, userId);
      
      // LOGUJEMY AKTYWNOŚĆ (ETAP 4)
      await ActivityService.log(supabase, userId, `stworzył zespół: ${name}`, team.id);

      const io = (req as any).io;
      if (io) {
        io.to(`user_${userId}`).emit('receive_notification', {
          title: 'Zespół',
          content: `Utworzono zespół: ${name}`
        });
      }

      res.status(201).json(team);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // GET /api/teams
  async listMyTeams(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const supabase = (req as any).supabase;

      const teams = await teamService.getMyTeams(supabase, userId);
      res.json(teams);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // POST /api/teams/:teamId/invite
  async invite(req: Request, res: Response) {
    try {
      const { email } = req.body;
      const { teamId } = req.params;
      const supabase = (req as any).supabase;
      const inviterId = (req as any).user.id;

      const member = await teamService.inviteMember((req as any).user, teamId as string, email);

      // LOGUJEMY AKTYWNOŚĆ (ETAP 4)
      await ActivityService.log(supabase, inviterId, `zaprosił/dodał użytkownika ${email} do zespołu`, teamId as string);

      const io = (req as any).io;
      if (io && member?.user_id) {
        io.to(`user_${member.user_id}`).emit('receive_notification', {
          title: 'Zaproszenie',
          content: 'Masz nowe zaproszenie do zespołu.'
        });
      }

      res.json({ message: 'Akcja wykonana pomyślnie', member });
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // GET /api/teams/invitations
  async listInvitations(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const invitations = await teamService.getInvitations(userId);
      res.json(invitations);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // POST /api/teams/invitations/:teamId/accept
  async acceptInvitation(req: Request, res: Response) {
    try {
      const { teamId } = req.params;
      const userId = (req as any).user.id;
      const supabase = (req as any).supabase;

      await teamService.acceptInvitation(teamId as string, userId);
      
      await ActivityService.log(supabase, userId, `zaakceptował zaproszenie do zespołu`, teamId as string);

      const io = (req as any).io;
      if (io) {
        const { data: team } = await supabaseAdmin
          .from('teams')
          .select('owner_id, name')
          .eq('id', teamId)
          .single();
        if (team?.owner_id) {
          io.to(`user_${team.owner_id}`).emit('receive_notification', {
            title: 'Zespół',
            content: `Użytkownik zaakceptował zaproszenie do zespołu ${team?.name || ''}`.trim()
          });
        }
      }

      res.json({ message: 'Zaproszenie zaakceptowane' });
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // GET /api/teams/:teamId/members
  async getMembers(req: Request, res: Response) {
    try {
      const { teamId } = req.params;
      const supabase = (req as any).supabase;
      await requireTeamAccess((req as any).user, teamId as string);
      const members = await teamService.getTeamDetails(supabase, teamId as string);
      // Zwracamy bezpośrednio tablicę członków
      res.json(members);
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // DELETE /api/teams/:teamId
  async deleteTeam(req: Request, res: Response) {
    try {
      const { teamId } = req.params;
      const userId = (req as any).user.id;
      const userRole = (req as any).user.role;
      const supabase = (req as any).supabase;

      await teamService.deleteTeam(teamId as string, userId, userRole);
      
      await ActivityService.log(supabase, userId, `usunął zespół o ID: ${teamId}`);

      const io = (req as any).io;
      if (io) {
        io.to(`team_${teamId}`).emit('receive_notification', {
          title: 'Zespół',
          content: 'Zespół został usunięty.'
        });
        io.in(`team_${teamId}`).socketsLeave(`team_${teamId}`);
      }

      res.json({ message: 'Zespół usunięty' });
    } catch (err: any) {
      sendError(res, err);
    }
  }

  // DELETE /api/teams/:teamId/members/:userId
  async removeMember(req: Request, res: Response) {
    try {
      const { teamId, userId: targetUserId } = req.params;
      const requesterId = (req as any).user.id;
      const requesterRole = (req as any).user.role;
      const supabase = (req as any).supabase;

      await teamService.removeMember(teamId as string, targetUserId as string, requesterId, requesterRole);
      
      await ActivityService.log(supabase, requesterId, `usunął użytkownika ${targetUserId} z zespołu ${teamId}`);

      const io = (req as any).io;
      if (io) {
        io.to(`user_${targetUserId}`).emit('receive_notification', {
          title: 'Zespół',
          content: 'Zostałeś usunięty z zespołu.'
        });
        // Otwarte połączenia byłego członka przestają dostawać wiadomości zespołu
        io.in(`user_${targetUserId}`).socketsLeave(`team_${teamId}`);
      }

      res.json({ message: 'Członek usunięty' });
    } catch (err: any) {
      sendError(res, err);
    }
  }
}
