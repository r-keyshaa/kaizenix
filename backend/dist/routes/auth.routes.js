"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("../controllers/auth.controller");
const auth_refreshToken_middleware_1 = require("../middlewares/auth.refreshToken.middleware");
const authRouter = (0, express_1.Router)();
authRouter.post('/register', auth_controller_1.register);
authRouter.post('/login', auth_controller_1.login);
authRouter.post('/google', auth_controller_1.google);
// Logout expects refresh token; no need for access token.
// We still validate the refresh token structure.
authRouter.post('/logout', auth_refreshToken_middleware_1.requireRefreshToken, auth_controller_1.logout);
exports.default = authRouter;
//# sourceMappingURL=auth.routes.js.map