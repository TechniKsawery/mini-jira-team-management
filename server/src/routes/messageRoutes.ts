import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import { uuidParam } from '../middlewares/validateMiddleware';
import { MessageController } from '../controllers/messageController';

const router = Router();
const controller = new MessageController();

router.use(authMiddleware);
router.param('userId', uuidParam);

router.get('/global', controller.getGlobal);
router.get('/private/:userId', controller.getPrivate);

export default router;
