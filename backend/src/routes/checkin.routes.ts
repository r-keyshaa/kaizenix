import { Router } from 'express';
import { requireAccessToken } from '../middlewares/auth.accessToken.middleware';
import { createCheckin, getCheckinCalendar } from '../controllers/checkin.controller';

const checkinRouter = Router();

checkinRouter.post('/', requireAccessToken, createCheckin);
checkinRouter.get('/calendar', requireAccessToken, getCheckinCalendar);

export default checkinRouter;
