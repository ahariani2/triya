/**
 * Pure business-day delivery date range calculator shared by storefront (`/order/success`)
 * and Cloud Functions (`emailTemplates.js`).
 */

const BUSINESS_TIMEZONE = 'America/Chicago';

const CHICAGO_DATE_PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function formatIsoCalendarDate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getObservedFixedHolidayKey(year, month, day) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  const dow = dt.getUTCDay();
  if (dow === 6) {
    dt.setUTCDate(dt.getUTCDate() - 1);
  } else if (dow === 0) {
    dt.setUTCDate(dt.getUTCDate() + 1);
  }
  return dt.toISOString().slice(0, 10);
}

function getNthWeekdayOfMonthKey(year, month, targetDow, nth) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const firstDow = first.getUTCDay();
  const offset = (targetDow - firstDow + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return formatIsoCalendarDate(year, month, day);
}

function getLastWeekdayOfMonthKey(year, month, targetDow) {
  const last = new Date(Date.UTC(year, month, 0));
  const lastDow = last.getUTCDay();
  const offset = (lastDow - targetDow + 7) % 7;
  const day = last.getUTCDate() - offset;
  return formatIsoCalendarDate(year, month, day);
}

const holidaySetCache = new Map();

/**
 * Compute major US USPS/federal holidays (including observed weekdays) for a calendar year.
 * Includes: New Year's Day, MLK Day, Presidents' Day, Memorial Day, Juneteenth,
 * Independence Day, Labor Day, Veterans Day, Thanksgiving, and Christmas Day.
 */
export function getUsFederalHolidaysForYear(year) {
  if (holidaySetCache.has(year)) {
    return holidaySetCache.get(year);
  }

  const holidays = new Set([
    // New Year's Day (include year+1 in case Jan 1 next year falls on Saturday -> Dec 31 of `year`)
    getObservedFixedHolidayKey(year, 1, 1),
    getObservedFixedHolidayKey(year + 1, 1, 1),
    // MLK Day: 3rd Monday in January
    getNthWeekdayOfMonthKey(year, 1, 1, 3),
    // Presidents' Day: 3rd Monday in February
    getNthWeekdayOfMonthKey(year, 2, 1, 3),
    // Memorial Day: Last Monday in May
    getLastWeekdayOfMonthKey(year, 5, 1),
    // Juneteenth: June 19 (observed)
    getObservedFixedHolidayKey(year, 6, 19),
    // Independence Day: July 4 (observed)
    getObservedFixedHolidayKey(year, 7, 4),
    // Labor Day: 1st Monday in September
    getNthWeekdayOfMonthKey(year, 9, 1, 1),
    // Veterans Day: November 11 (observed)
    getObservedFixedHolidayKey(year, 11, 11),
    // Thanksgiving: 4th Thursday in November
    getNthWeekdayOfMonthKey(year, 11, 4, 4),
    // Christmas Day: December 25 (observed)
    getObservedFixedHolidayKey(year, 12, 25),
  ]);

  holidaySetCache.set(year, holidays);
  return holidays;
}

export function isUsFederalHoliday(utcCalendarDate) {
  const key = utcCalendarDate.toISOString().slice(0, 10);
  const year = utcCalendarDate.getUTCFullYear();
  return getUsFederalHolidaysForYear(year).has(key);
}

function getChicagoCalendarDate(date) {
  const parts = CHICAGO_DATE_PARTS_FORMATTER.formatToParts(date);
  let year;
  let month;
  let day;
  for (const part of parts) {
    if (part.type === 'year') year = Number.parseInt(part.value, 10);
    else if (part.type === 'month') month = Number.parseInt(part.value, 10);
    else if (part.type === 'day') day = Number.parseInt(part.value, 10);
  }
  return new Date(Date.UTC(year, month - 1, day));
}

function normalizeDate(input) {
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return new Date(input.getTime());
  }
  if (typeof input === 'number' || typeof input === 'string') {
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (typeof input?.toDate === 'function') {
    const parsed = input.toDate();
    if (parsed instanceof Date && !Number.isNaN(parsed.getTime())) return parsed;
  }
  if (typeof input?._seconds === 'number') {
    return new Date(input._seconds * 1000);
  }
  if (typeof input?.seconds === 'number') {
    return new Date(input.seconds * 1000);
  }
  return new Date();
}

/**
 * Add `businessDays` Mon–Fri business days to `startDate` (using `America/Chicago` calendar dates),
 * skipping weekends and major US USPS/federal holidays (including observed weekdays).
 */
export function addBusinessDays(startDate, businessDays) {
  const base = normalizeDate(startDate);
  const cursor = getChicagoCalendarDate(base);
  let remaining = Math.max(0, Math.floor(Number(businessDays) || 0));

  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dayOfWeek = cursor.getUTCDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6 && !isUsFederalHoliday(cursor)) {
      remaining -= 1;
    }
  }
  return cursor;
}

function getItemProcessingWindow(item) {
  const explicitMode =
    item?.fulfillmentMode ||
    item?.fulfillment?.mode ||
    (item?.inventoryType === 'made_to_order' ? 'MADE_TO_ORDER' : null);

  if (explicitMode === 'MADE_TO_ORDER') {
    return { min: 2, max: 4 };
  }
  if (explicitMode === 'IN_STOCK') {
    return { min: 1, max: 2 };
  }

  // Fallback heuristic for order line-item snapshots (where custom/final-sale items are made to order)
  const isCustomOrMadeToOrder =
    item?.isFinalSale === true ||
    Boolean(item?.personalizationNote && String(item.personalizationNote).trim()) ||
    /2\s*[–-]\s*4/i.test(String(item?.leadTimeText || ''));

  return isCustomOrMadeToOrder ? { min: 2, max: 4 } : { min: 1, max: 2 };
}

function getCarrierTransitWindow(shippingTier) {
  const normalized = String(shippingTier || 'STANDARD').trim().toUpperCase();
  if (
    normalized === 'EXPEDITED' ||
    normalized === 'EXPRESS' ||
    normalized === 'PRIORITY'
  ) {
    return { min: 2, max: 3 };
  }
  return { min: 3, max: 5 };
}

/**
 * Compute estimated delivery date range (processing + transit business days, skipping weekends).
 *
 * Processing:
 * - `IN_STOCK`: 1–2 business days
 * - `MADE_TO_ORDER`: 2–4 business days
 * - Multiple items: takes the max processing window across all items
 *
 * Carrier Transit:
 * - `STANDARD` (default): 3–5 business days
 * - `EXPEDITED`: 2–3 business days
 */
export function computeEstimatedDeliveryRange({
  items = [],
  shippingTier = 'STANDARD',
  orderDate = new Date(),
} = {}) {
  const itemList = Array.isArray(items) && items.length > 0 ? items : [{}];

  let procMin = 1;
  let procMax = 2;
  for (const item of itemList) {
    const win = getItemProcessingWindow(item);
    if (win.min > procMin) procMin = win.min;
    if (win.max > procMax) procMax = win.max;
  }

  const transit = getCarrierTransitWindow(shippingTier);
  const totalMin = procMin + transit.min;
  const totalMax = procMax + transit.max;

  const baseDate = normalizeDate(orderDate);
  const earliestDate = addBusinessDays(baseDate, totalMin);
  const latestDate = addBusinessDays(baseDate, totalMax);

  const earliestFormatted = MONTH_DAY_FORMATTER.format(earliestDate);
  const latestFormatted = MONTH_DAY_FORMATTER.format(latestDate);
  const formattedRange = `${earliestFormatted} – ${latestFormatted}`;

  return {
    processingDays: { min: procMin, max: procMax },
    transitDays: transit,
    totalBusinessDays: { min: totalMin, max: totalMax },
    earliestDate,
    latestDate,
    formattedRange,
    label: `Estimated Delivery: ${formattedRange}`,
  };
}
