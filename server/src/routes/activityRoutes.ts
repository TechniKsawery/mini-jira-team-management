import { Router } from 'express';
import { ActivityController } from '../controllers/activityController';
import { authMiddleware } from '../middlewares/auth';
import { checkRole } from '../middlewares/roleMiddleware';

const router = Router();
const controller = new ActivityController();

// Pobieranie historii aktywności (tylko root, admin i moderator)
router.get('/', authMiddleware, checkRole(['root', 'admin', 'moderator']), controller.getHistory);

export default router;
