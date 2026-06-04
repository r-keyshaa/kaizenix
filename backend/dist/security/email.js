"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeEmail = normalizeEmail;
exports.encryptEmailDeterministic = encryptEmailDeterministic;
exports.decryptEmail = decryptEmail;
exports.validateEmailBasic = validateEmailBasic;
exports.getDeterministicIvHex = getDeterministicIvHex;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
function pkcs7Pad(buf, blockSize) {
    const padLen = blockSize - (buf.length % blockSize);
    const padding = Buffer.alloc(padLen, padLen);
    return Buffer.concat([buf, padding]);
}
function pkcs7Unpad(buf) {
    if (buf.length === 0)
        throw new Error('Invalid padded plaintext');
    const padLen = buf[buf.length - 1];
    if (padLen === undefined)
        throw new Error('Invalid padding length');
    if (padLen <= 0 || padLen > 16)
        throw new Error('Invalid padding length');
    for (let i = 0; i < padLen; i++) {
        const b = buf[buf.length - 1 - i];
        if (b === undefined)
            throw new Error('Invalid padding bytes');
        if (b !== padLen)
            throw new Error('Invalid padding bytes');
    }
    return buf.subarray(0, buf.length - padLen);
}
function deriveIvFromEmail(emailCanonical) {
    // Deterministic IV derived from email via HMAC.
    // This ensures the same email encrypts deterministically so we can enforce UNIQUE(email) using encrypted value.
    const h = crypto_1.default.createHmac('sha256', env_1.env.EMAIL_ENC_HMAC_KEY_32B).update(`iv:${emailCanonical}`).digest();
    // AES block size = 16 bytes
    return h.subarray(0, 16);
}
function getAesKey32B() {
    const keyRaw = Buffer.from(env_1.env.EMAIL_ENC_KEY_32B, 'base64');
    if (keyRaw.length !== 32) {
        throw new Error('EMAIL_ENC_KEY_32B must be base64-encoded and decode to exactly 32 bytes (256-bit key).');
    }
    return keyRaw;
}
function normalizeEmail(email) {
    return email.trim().toLowerCase();
}
function encryptEmailDeterministic(email) {
    const emailCanonical = normalizeEmail(email);
    const iv = deriveIvFromEmail(emailCanonical); // 16 bytes
    const key = getAesKey32B();
    const blockSize = 16;
    const plaintext = Buffer.from(emailCanonical, 'utf8');
    const padded = pkcs7Pad(plaintext, blockSize);
    const cipher = crypto_1.default.createCipheriv('aes-256-cbc', key, iv);
    cipher.setAutoPadding(false);
    const ciphertext = Buffer.concat([cipher.update(padded), cipher.final()]);
    const ciphertextBase64 = ciphertext.toString('base64');
    const hmac = crypto_1.default
        .createHmac('sha256', env_1.env.EMAIL_ENC_HMAC_KEY_32B)
        .update(`hmac:${emailCanonical}`)
        .digest();
    // Store deterministic values in DB columns to satisfy UNIQUE constraints without altering schema.
    // - email column stores encryptedEmail as base64 ciphertext.
    // - Additionally store emailHash via google_id/password_hash? Not available in schema.
    // So we return only deterministic encryptedEmail; the hmac can be used by callers if needed elsewhere.
    const hmacHex = hmac.toString('hex');
    const encryptedEmail = ciphertextBase64;
    return {
        encryptedEmail,
        encryptedEmailHash: hmacHex,
    };
}
function decryptEmail(encryptedEmailBase64) {
    // Deterministic IV derivation requires the plaintext, but we don't have it.
    // Therefore deterministic encryption is not decryptable without external mapping.
    // For security (and since schema requires encrypted-at-rest with UNIQUE), we avoid decryption.
    // This function exists for internal admin tooling only, and will always throw to prevent misuse.
    // If you truly need decryption, you must also store IV or use non-deterministic encryption.
    throw new Error('Decryption is intentionally disabled for deterministic encrypted emails.');
}
function validateEmailBasic(email) {
    // Strict enough for API usage; database uniqueness is enforced by encryption + UNIQUE.
    // Use a conservative regex rather than placeholders.
    const trimmed = email.trim();
    if (trimmed.length < 6 || trimmed.length > 254)
        return false;
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(trimmed);
}
function getDeterministicIvHex(email) {
    const emailCanonical = normalizeEmail(email);
    return deriveIvFromEmail(emailCanonical).toString('hex');
}
//# sourceMappingURL=email.js.map