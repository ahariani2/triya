/**
 * Pure business-day delivery date range calculator shared by storefront (`/order/success`)
 * and Cloud Functions (`emailTemplates.js`).
 */

const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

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
 * Add `businessDays` Mon–Fri days to `startDate` (in UTC calendar days), skipping Saturday & Sunday.
 */
export function addBusinessDays(startDate, businessDays) {
  const base = normalizeDate(startDate);
  const cursor = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );
  let remaining = Math.max(0, Math.floor(Number(businessDays) || 0));

  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dayOfWeek = cursor.getUTCDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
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
