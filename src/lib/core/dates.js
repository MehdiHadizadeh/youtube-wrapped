const ENGLISH_MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
};

const JALALI_MONTHS = {
  "فروردین": 1, "اردیبهشت": 2, "خرداد": 3, "تیر": 4, "مرداد": 5, "شهریور": 6,
  "مهر": 7, "آبان": 8, "آذر": 9, "دی": 10, "بهمن": 11, "اسفند": 12,
};

// Minutes east of UTC. Meanings follow CLDR English, where CST/IST/BST are US Central, India, British Summer.
const ZONE_ABBREVIATIONS = {
  UTC: 0, GMT: 0, WET: 0, WEST: 60, BST: 60, CET: 60, CEST: 120, EET: 120, EEST: 180,
  MSK: 180, IRST: 210, IRDT: 270, IST: 330, PKT: 300, SGT: 480, HKT: 480, AWST: 480,
  JST: 540, KST: 540, ACST: 570, ACDT: 630, AEST: 600, AEDT: 660, NZST: 720, NZDT: 780,
  AST: -240, ADT: -180, EST: -300, EDT: -240, CST: -360, CDT: -300,
  MST: -420, MDT: -360, PST: -480, PDT: -420, AKST: -540, AKDT: -480, HST: -600,
};

const DAY_MS = 86400000;

export function normalizeDigits(text) {
  return text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function normalize(text) {
  return normalizeDigits(text)
    .replace(/[‎‏‪-‮⁦-⁩]/g, "")
    .replace(/−/g, "-")
    .replace(/[   ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 33-year rule; matches the jalaali-js reference for Jalali years 1200-1600.
export function isJalaliLeapYear(year) {
  return (((25 * year + 11) % 33) + 33) % 33 < 8;
}

function jalaliMonthLength(year, month) {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return isJalaliLeapYear(year) ? 30 : 29;
}

/** Returns { year, month, day } in the Gregorian calendar, or null for an invalid Jalali date. */
export function jalaliToGregorian(jy, jm, jd) {
  if (jm < 1 || jm > 12 || jd < 1 || jd > jalaliMonthLength(jy, jm)) return null;

  // Anchor: 1 Farvardin 1404 = 2025-03-21.
  let days = 0;
  for (let y = 1404; y < jy; y++) days += isJalaliLeapYear(y) ? 366 : 365;
  for (let y = jy; y < 1404; y++) days -= isJalaliLeapYear(y) ? 366 : 365;
  days += (jm <= 7 ? (jm - 1) * 31 : 186 + (jm - 7) * 30) + jd - 1;

  const date = new Date(Date.UTC(2025, 2, 21) + days * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function parseOffsetMinutes(text) {
  const numeric =
    text.match(/(?:GMT|UTC) ?([+-])(\d{1,2})(?::?(\d{2}))?(?!\d)/) ||
    text.match(/([+-])(\d{1,2}):(\d{2})(?!\d)/);
  if (numeric) {
    const sign = numeric[1] === "-" ? -1 : 1;
    return sign * (Number(numeric[2]) * 60 + Number(numeric[3] || 0));
  }
  const abbreviation = text.match(/\b([A-Z]{2,5})\b/);
  if (abbreviation && abbreviation[1] in ZONE_ABBREVIATIONS) {
    return ZONE_ABBREVIATIONS[abbreviation[1]];
  }
  return null;
}

/**
 * Parses a Takeout activity timestamp into an ISO 8601 UTC string, or returns null.
 * Handles "Nov 8, 2026, 3:17:40 AM GMT+03:30", "8 Nov 2026, 15:17:40 CET"
 * and Jalali "۲۶ آبان ۱۴۰۴، ۲۲:۳۱:۲۵ +۰۳:۳۰ گرینویچ".
 */
export function parseTakeoutDate(raw) {
  const text = normalize(raw);

  const time = text.match(/(\d{1,2}):(\d{2}):(\d{2})(?:\s?([AaPp])\.?[Mm]\.?)?/);
  if (!time) return null;

  const rest = text.slice(time.index + time[0].length);
  const offset = parseOffsetMinutes(rest);
  if (offset === null) return null;

  let hour = Number(time[1]);
  const minute = Number(time[2]);
  const second = Number(time[3]);
  if (time[4]) {
    if (hour < 1 || hour > 12) return null;
    const pm = time[4].toLowerCase() === "p";
    hour = (hour % 12) + (pm ? 12 : 0);
  }
  if (hour > 23 || minute > 59 || second > 59) return null;

  const datePart = text.slice(0, time.index);
  const words = datePart.match(/[A-Za-z]+|[؀-ۿ]+/g) || [];
  const numbers = (datePart.match(/\d+/g) || []).map(Number);
  const yearIndex = numbers.findIndex((n) => n >= 1000);
  if (yearIndex === -1 || numbers.length !== 2) return null;
  const year = numbers[yearIndex];
  const day = numbers[1 - yearIndex];

  let ymd = null;
  const jalaliMonth = words.map((w) => JALALI_MONTHS[w]).find(Boolean);
  const englishMonth = words.map((w) => ENGLISH_MONTHS[w.toLowerCase()]).find(Boolean);
  if (jalaliMonth) {
    ymd = jalaliToGregorian(year, jalaliMonth, day);
  } else if (englishMonth) {
    ymd = { year, month: englishMonth, day };
  }
  if (!ymd) return null;

  const local = Date.UTC(ymd.year, ymd.month - 1, ymd.day, hour, minute, second);
  const check = new Date(local);
  if (check.getUTCDate() !== ymd.day || check.getUTCMonth() !== ymd.month - 1) return null;

  return new Date(local - offset * 60000).toISOString();
}
