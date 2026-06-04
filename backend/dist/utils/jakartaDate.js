"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getJakartaNow = getJakartaNow;
exports.getJakartaDateParts = getJakartaDateParts;
exports.toJakartaISODate = toJakartaISODate;
exports.addDaysToJakartaDate = addDaysToJakartaDate;
exports.getJakartaTodayISO = getJakartaTodayISO;
exports.getJakartaYesterdayISO = getJakartaYesterdayISO;
exports.getPastDaysJakartaISO = getPastDaysJakartaISO;
function getJakartaNow() {
    return new Date();
}
function getJakartaDateParts(date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(date);
    const yearStr = parts.find((p) => p.type === 'year')?.value;
    const monthStr = parts.find((p) => p.type === 'month')?.value;
    const dayStr = parts.find((p) => p.type === 'day')?.value;
    const year = yearStr ? Number(yearStr) : NaN;
    const month = monthStr ? Number(monthStr) : NaN;
    const day = dayStr ? Number(dayStr) : NaN;
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
        throw new Error('Failed to compute Asia/Jakarta date parts');
    }
    return { year, month, day };
}
function toJakartaISODate(date) {
    const { year, month, day } = getJakartaDateParts(date);
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
}
function addDaysToJakartaDate(isoDate, deltaDays) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
    if (!m)
        throw new Error('Invalid ISO date');
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    // Create a Date object in UTC from the components, then shift, then re-format for Jakarta.
    // This avoids DST ambiguity in local conversions because we always re-format in Asia/Jakarta.
    const utcMillis = Date.UTC(year, month - 1, day);
    const shifted = new Date(utcMillis + deltaDays * 24 * 60 * 60 * 1000);
    return toJakartaISODate(shifted);
}
function getJakartaTodayISO() {
    return toJakartaISODate(getJakartaNow());
}
function getJakartaYesterdayISO() {
    const today = getJakartaTodayISO();
    return addDaysToJakartaDate(today, -1);
}
function getPastDaysJakartaISO(countDays, endIsoDate) {
    if (!Number.isInteger(countDays) || countDays <= 0) {
        throw new Error('countDays must be a positive integer');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endIsoDate)) {
        throw new Error('endIsoDate must be YYYY-MM-DD');
    }
    const result = [];
    for (let i = countDays - 1; i >= 0; i -= 1) {
        result.push(addDaysToJakartaDate(endIsoDate, -i));
    }
    return result;
}
//# sourceMappingURL=jakartaDate.js.map