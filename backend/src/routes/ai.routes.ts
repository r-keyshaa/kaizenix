import { Router } from 'express';
import { requireAccessToken } from '../middlewares/auth.accessToken.middleware';
import { aiChatSseController } from '../controllers/ai.controller';
import { sensitiveRouteMiddleware } from '../app';

const aiRouter = Router();

aiRouter.post('/chat', requireAccessToken, sensitiveRouteMiddleware, aiChatSseController);

export default aiRouter;

