import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTakeoutDate, jalaliToGregorian, isJalaliLeapYear } from "../src/lib/core/dates.js";

test("English US format with GMT offset", () => {
  assert.equal(parseTakeoutDate("Mar 14, 2025, 3:17:40 AM GMT+03:30"), "2025-03-13T23:47:40.000Z");
  assert.equal(parseTakeoutDate("Nov 23, 2025, 1:38:42 AM GMT+03:30"), "2025-11-22T22:08:42.000Z");
  assert.equal(parseTakeoutDate("Jul 2, 2019, 4:44:45 PM GMT+03:30"), "2019-07-02T13:14:45.000Z");
});

test("12 AM and 12 PM", () => {
  assert.equal(parseTakeoutDate("Jan 1, 2025, 12:00:00 AM GMT+00:00"), "2025-01-01T00:00:00.000Z");
  assert.equal(parseTakeoutDate("Jan 1, 2025, 12:00:00 PM GMT+00:00"), "2025-01-01T12:00:00.000Z");
});

test("narrow no-break space before AM/PM", () => {
  assert.equal(parseTakeoutDate("Mar 14, 2025, 3:17:40 AM GMT+03:30"), "2025-03-13T23:47:40.000Z");
});

test("offsets under one hour keep their sign and minutes", () => {
  assert.equal(parseTakeoutDate("Jan 1, 2025, 12:00:00 PM GMT+00:30"), "2025-01-01T11:30:00.000Z");
  assert.equal(parseTakeoutDate("Jan 1, 2025, 12:00:00 PM GMT-00:30"), "2025-01-01T12:30:00.000Z");
  assert.equal(parseTakeoutDate("Jan 1, 2025, 12:00:00 PM GMT−05:00"), "2025-01-01T17:00:00.000Z");
  assert.equal(parseTakeoutDate("Jan 1, 2025, 12:00:00 PM GMT"), "2025-01-01T12:00:00.000Z");
});

test("timezone abbreviations", () => {
  assert.equal(parseTakeoutDate("Nov 26, 2025, 2:34:02 PM CET"), "2025-11-26T13:34:02.000Z");
  assert.equal(parseTakeoutDate("Jul 4, 2025, 9:00:00 AM PDT"), "2025-07-04T16:00:00.000Z");
});

test("day-first 24-hour format", () => {
  assert.equal(parseTakeoutDate("8 Nov 2026, 15:17:40 GMT+01:00"), "2026-11-08T14:17:40.000Z");
});

test("Persian Jalali format", () => {
  assert.equal(parseTakeoutDate("۲۶ آبان ۱۴۰۴، ۲۲:۳۱:۲۵ ‎+۰۳:۳۰ گرینویچ"), "2025-11-17T19:01:25.000Z");
  assert.equal(parseTakeoutDate("۱ فروردین ۱۴۰۴، ۰۰:۰۰:۰۰ +۰۰:۰۰ گرینویچ"), "2025-03-21T00:00:00.000Z");
});

test("rejects unparseable or impossible dates", () => {
  assert.equal(parseTakeoutDate("Watched at 6:43 PM"), null);
  assert.equal(parseTakeoutDate("Feb 30, 2025, 1:00:00 AM GMT+00:00"), null);
  assert.equal(parseTakeoutDate("Feb 3, 2025, 13:00:00 AM GMT+00:00"), null);
  assert.equal(parseTakeoutDate("Feb 3, 2025, 1:00:00 AM XYZT"), null);
  assert.equal(parseTakeoutDate("۳۰ اسفند ۱۴۰۴، ۰۰:۰۰:۰۰ +۰۰:۰۰"), null);
});

test("Jalali anchors verified against jalaali-js and ICU", () => {
  const anchors = [
    [[1404, 1, 1], [2025, 3, 21]],
    [[1403, 12, 30], [2025, 3, 20]],
    [[1404, 8, 26], [2025, 11, 17]],
    [[1404, 12, 29], [2026, 3, 20]],
    [[1405, 1, 1], [2026, 3, 21]],
    [[1406, 1, 1], [2027, 3, 21]],
    [[1407, 1, 1], [2028, 3, 20]],
    [[1407, 12, 29], [2029, 3, 19]],
    [[1408, 1, 1], [2029, 3, 20]],
    [[1408, 12, 30], [2030, 3, 20]],
    [[1409, 1, 1], [2030, 3, 21]],
    [[1405, 8, 18], [2026, 11, 9]],
    [[1399, 7, 1], [2020, 9, 22]],
  ];
  for (const [[jy, jm, jd], [year, month, day]] of anchors) {
    assert.deepEqual(jalaliToGregorian(jy, jm, jd), { year, month, day }, `${jy}/${jm}/${jd}`);
  }
  assert.equal(jalaliToGregorian(1404, 12, 30), null);
  assert.equal(jalaliToGregorian(1407, 12, 30), null);
});

test("Jalali leap years 1395-1420", () => {
  const leaps = [];
  for (let y = 1395; y <= 1420; y++) if (isJalaliLeapYear(y)) leaps.push(y);
  assert.deepEqual(leaps, [1395, 1399, 1403, 1408, 1412, 1416, 1420]);
});
