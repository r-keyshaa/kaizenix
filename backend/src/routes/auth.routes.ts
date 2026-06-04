import { Router } from 'express';
import { register, login, google, logout } from '../controllers/auth.controller';
import { requireAccessToken } from '../middlewares/auth.accessToken.middleware';
import { requireRefreshToken } from '../middlewares/auth.refreshToken.middleware';

const authRouter = Router();

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/google', google);

// Logout expects refresh token; no need for access token.
// We still validate the refresh token structure.
authRouter.post('/logout', requireRefreshToken, logout);

export default authRouter;
