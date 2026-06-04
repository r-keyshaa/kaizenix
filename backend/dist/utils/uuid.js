"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uuidV4 = uuidV4;
const crypto_1 = require("crypto");
function uuidV4() {
    return (0, crypto_1.randomUUID)();
}
//# sourceMappingURL=uuid.js.map