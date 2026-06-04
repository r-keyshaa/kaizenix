"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_accessToken_middleware_1 = require("../middlewares/auth.accessToken.middleware");
const ai_controller_1 = require("../controllers/ai.controller");
const app_1 = require("../app");
const aiRouter = (0, express_1.Router)();
aiRouter.post('/chat', auth_accessToken_middleware_1.requireAccessToken, app_1.sensitiveRouteMiddleware, ai_controller_1.aiChatSseController);
exports.default = aiRouter;
//# sourceMappingURL=ai.routes.js.map