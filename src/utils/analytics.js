import { logEvent } from 'firebase/analytics';
import { analytics } from '../firebase';

/**
 * Log a generic custom event to Firebase Analytics.
 * In development mode, logs events to the console for easy debugging.
 * 
 * @param {string} name - Event name (e.g., 'click_cta', 'form_submit')
 * @param {Object} [params] - Event parameters/metadata
 */
export const trackEvent = (name, params = {}) => {
  // Add timestamp and hostname to all events for context
  const eventParams = {
    ...params,
    hostname: window.location.hostname,
    timestamp: new Date().toISOString()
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
  } else {
    if (import.meta.env.DEV) {
      console.log(`%c[Analytics Dev Mock] ${name}`, 'color: #6B7280; font-style: italic;', eventParams);
    }
  }
};

/**
 * Track page views (particularly useful for SPAs with HashRouter/BrowserRouter).
 * 
 * @param {string} pagePath - The relative path (e.g., '/business', '/rishta')
 * @param {string} [pageTitle] - The document/page title
 */
export const trackPageView = (pagePath, pageTitle) => {
  const title = pageTitle || document.title;
  trackEvent('page_view', {
    page_path: pagePath,
    page_title: title,
    page_location: window.location.href
  });
};

/**
 * Track a Call-To-Action (CTA) or button click.
 * 
 * @param {string} ctaName - Name/Label of the button/CTA clicked
 * @param {string} section - Section of the page where the click occurred
 * @param {Object} [additionalParams] - Optional metadata (e.g., destination URL)
 */
export const trackClick = (ctaName, section, additionalParams = {}) => {
  trackEvent('click_cta', {
    cta_name: ctaName,
    page_section: section,
    ...additionalParams
  });
};

/**
 * Track steps in form submissions (e.g., B2B quote form).
 * 
 * @param {string} formName - Identifier of the form (e.g., 'b2b_inquiry')
 * @param {string} step - The step or outcome (e.g., 'start', 'validation_error', 'success')
 * @param {Object} [additionalParams] - Form-related details (do not include sensitive PII)
 */
export const trackFormSubmission = (formName, step, additionalParams = {}) => {
  trackEvent('form_submission', {
    form_name: formName,
    form_step: step,
    ...additionalParams
  });
};
