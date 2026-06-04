"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_accessToken_middleware_1 = require("../middlewares/auth.accessToken.middleware");
const checkin_controller_1 = require("../controllers/checkin.controller");
const checkinRouter = (0, express_1.Router)();
checkinRouter.post('/', auth_accessToken_middleware_1.requireAccessToken, checkin_controller_1.createCheckin);
checkinRouter.get('/calendar', auth_accessToken_middleware_1.requireAccessToken, checkin_controller_1.getCheckinCalendar);
exports.default = checkinRouter;
//# sourceMappingURL=checkin.routes.js.map