"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const argon2_1 = __importDefault(require("argon2"));
async function hashPassword(plainPassword) {
    const password = plainPassword;
    return {
        passwordHash: await argon2_1.default.hash(password, {
            type: argon2_1.default.argon2id,
        }),
    };
}
async function verifyPassword(plainPassword, passwordHash) {
    const verified = await argon2_1.default.verify(passwordHash, plainPassword);
    return { verified };
}
//# sourceMappingURL=password.js.map