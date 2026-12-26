import { logEvent } from 'firebase/analytics';
import { analytics } from '../firebase';

/**
 * Respect Global Privacy Control (`navigator.globalPrivacyControl`) per TDD §5.2.
 */
export function isAnalyticsOptedOut() {
  if (typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true) {
    return true;
  }
  return false;
}

/**
 * Strip `session_id` (and other sensitive checkout query params) from GA4 page paths/URLs.
 */
export function sanitizeAnalyticsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) {
    return '';
  }
  try {
    const isAbsolute = /^https?:\/\//i.test(rawUrl);
    const parsed = new URL(rawUrl, 'https://triyadesigns.com');
    parsed.searchParams.delete('session_id');
    parsed.searchParams.delete('email');
    parsed.searchParams.delete('orderId');
    parsed.searchParams.delete('orderNumber');
    if (isAbsolute) {
      return parsed.toString();
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return rawUrl
      .replace(/([?&])(session_id|email|orderId|orderNumber)=[^&#]*/gi, '$1')
      .replace(/[?&]+$/, '');
  }
}

/**
 * One-way opaque hash for GA4 `transaction_id` so raw `orderNumber` is never sent to GA4.
 */
export async function hashTransactionId(orderNumber) {
  const input = String(orderNumber || '').trim();
  if (!input) return '';

  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const data = new TextEncoder().encode(`triya-ga4:${input}`);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 24);
  }

  // Deterministic non-reversible FNV-1a fallback for environments without WebCrypto subtle
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `tx_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Log a generic custom event to Firebase Analytics (no-op when GPC is enabled).
 */
export const trackEvent = (name, params = {}) => {
  if (isAnalyticsOptedOut()) {
    return;
  }

  const eventParams = {
    ...params,
    hostname: typeof window !== 'undefined' ? window.location.hostname : 'unknown',
    timestamp: new Date().toISOString(),
  };

  if (analytics) {
    try {
      logEvent(analytics, name, eventParams);
      if (import.meta.env.DEV) {
        console.log(`%c[Analytics Event] ${name}`, 'color: #10B981; font-weight: bold;', eventParams);
      }
    } catch (error) {
      console.error(`[Analytics Error] Failed to log event "${name}":`, error);
    }
  } else if (import.meta.env.DEV) {
    console.log(`%c[Analytics Dev Mock] ${name}`, 'color: #6B7280; font-style: italic;', eventParams);
  }
};

/**
 * Track page views while stripping `session_id` from `page_path` and `page_location`.
 */
export const trackPageView = (pagePath, pageTitle) => {
  if (isAnalyticsOptedOut()) {
    return;
  }
  const title = pageTitle || (typeof document !== 'undefined' ? document.title : '');
  const href = typeof window !== 'undefined' ? window.location.href : '';
  trackEvent('page_view', {
    page_path: sanitizeAnalyticsUrl(pagePath),
    page_title: title,
    page_location: sanitizeAnalyticsUrl(href),
  });
};

export const trackClick = (ctaName, section, additionalParams = {}) => {
  trackEvent('click_cta', {
    cta_name: ctaName,
    page_section: section,
    ...additionalParams,
  });
};

export const trackFormSubmission = (formName, step, additionalParams = {}) => {
  trackEvent('form_submission', {
    form_name: formName,
    form_step: step,
    ...additionalParams,
  });
};
