import { ProductDocSchema } from '../shared/schemas/product.js';
import { formatCurrencyCents } from '../shared/utils/money.js';
import { escapeHtml } from '../shared/utils/sanitize.js';
import { isAllowedCheckoutOrigin } from './createCheckoutSession.js';

export const DEFAULT_OG_ORIGIN = 'https://triyadesigns.com';

export function resolveSafeOgOrigin(origin) {
  const candidate = typeof origin === 'string' ? origin.trim() : '';
  return isAllowedCheckoutOrigin(candidate) ? candidate : DEFAULT_OG_ORIGIN;
}

/**
 * Inject dynamic OpenGraph meta tags for `/product/:sku` social link unfurling
 * (Instagram, WhatsApp, iMessage) per TDD v2.1 §1.1 & §4.
 */
export async function renderProductOgHtml({
  sku,
  db,
  baseHtml,
  origin = DEFAULT_OG_ORIGIN,
}) {
  const cleanSku = typeof sku === 'string' ? sku.trim() : '';
  if (!cleanSku) {
    return { statusCode: 200, html: baseHtml, matched: false };
  }

  const snap = await db.collection('products').doc(cleanSku).get();
  if (!snap.exists) {
    return { statusCode: 200, html: baseHtml, matched: false };
  }

  const parsed = ProductDocSchema.safeParse({ sku: snap.id, ...snap.data() });
  if (!parsed.success || !parsed.data.active) {
    return { statusCode: 200, html: baseHtml, matched: false };
  }

  const product = parsed.data;
  const primaryMedia = product.media.find((m) => m.isPrimary) || product.media[0];
  const activeVariants = (product.directCheckout?.variants || []).filter((v) => v.active);
  const minPriceCents =
    activeVariants.length > 0 ? Math.min(...activeVariants.map((v) => v.priceCents)) : null;

  const titleText = minPriceCents
    ? `${product.title} — ${formatCurrencyCents(minPriceCents)} | Triya Designs`
    : `${product.title} | Triya Designs`;

  const normalizedOrigin = resolveSafeOgOrigin(origin).replace(/\/+$/, '');
  const rawImageUrl = primaryMedia?.url || '';
  const absoluteImageUrl = rawImageUrl.startsWith('/')
    ? `${normalizedOrigin}${rawImageUrl}`
    : rawImageUrl;

  const ogTags = [
    `<meta property="og:type" content="product" />`,
    `<meta property="og:title" content="${escapeHtml(titleText)}" />`,
    `<meta property="og:description" content="${escapeHtml(product.subtitle)}" />`,
    `<meta property="og:image" content="${escapeHtml(absoluteImageUrl)}" />`,
    `<meta property="og:url" content="${escapeHtml(`${normalizedOrigin}/product/${encodeURIComponent(product.sku)}`)}" />`,
    ...(minPriceCents
      ? [
          `<meta property="product:price:amount" content="${(minPriceCents / 100).toFixed(2)}" />`,
          `<meta property="product:price:currency" content="USD" />`,
        ]
      : []),
  ].join('\n    ');

  const html = baseHtml.includes('</head>')
    ? baseHtml.replace('</head>', `    ${ogTags}\n  </head>`)
    : `${ogTags}\n${baseHtml}`;

  return { statusCode: 200, html, matched: true };
}
