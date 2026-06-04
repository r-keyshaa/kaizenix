"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisClient = exports.redisConfig = void 0;
exports.ensureRedisConnected = ensureRedisConnected;
const redis_1 = require("redis");
function getEnv(name, defaultValue) {
    const raw = process.env[name];
    if (raw === undefined || raw === '')
        return defaultValue;
    return raw;
}
exports.redisConfig = {
    url: getEnv('REDIS_URL', 'redis://127.0.0.1:6379'),
};
exports.redisClient = (0, redis_1.createClient)({
    url: exports.redisConfig.url,
});
async function ensureRedisConnected() {
    // Safe to call multiple times; redis client manages connection state.
    if (!exports.redisClient.isOpen) {
        await exports.redisClient.connect();
    }
}
//# sourceMappingURL=redis.js.map