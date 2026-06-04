"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mysqlPool = void 0;
const promise_1 = require("mysql2/promise");
function getEnvNumber(name, defaultValue) {
    const raw = process.env[name];
    if (raw === undefined || raw === '')
        return defaultValue;
    const n = Number(raw);
    if (!Number.isFinite(n))
        return defaultValue;
    return n;
}
const host = (process.env.MYSQL_HOST ?? '127.0.0.1').trim();
const port = getEnvNumber('MYSQL_PORT', 3306);
const user = (process.env.MYSQL_USER ?? 'root').trim();
const password = (process.env.MYSQL_PASSWORD ?? '').trim();
const database = (process.env.MYSQL_DATABASE ?? 'kaizenix').trim();
// Maximum of 100 active connections as required.
const connectionLimit = Math.min(100, Math.max(1, getEnvNumber('MYSQL_CONNECTION_LIMIT', 100)));
exports.mysqlPool = (0, promise_1.createPool)({
    host,
    port,
    user,
    password,
    database,
    connectionLimit,
    // Keeps connections from timing out in idle periods.
    // mysql2 will send periodic ping (when used) and supports keepAlive on underlying socket.
    // These are safe defaults for production.
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    // Avoid surprises with dates/timezones.
    timezone: 'Z',
    // Use namedPlaceholders only if you rely on it; otherwise defaults are fine.
    // Rows will be returned as plain objects.
    namedPlaceholders: false,
    // Ensure strict parsing/typing.
    decimalNumbers: true,
    // In production, prepare statements are handled by mysql2 as needed.
    // Setting this to true helps prevent some classes of issues.
    // (mysql2: default is false; leaving explicit avoids ambiguity)
    supportBigNumbers: true,
});
//# sourceMappingURL=mysql.js.map