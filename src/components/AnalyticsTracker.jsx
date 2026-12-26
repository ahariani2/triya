import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from '../utils/analytics';
import { initTelemetryListeners, trackTelemetry } from '../utils/telemetry';

/**
 * AnalyticsTracker is a utility component that listens to route changes
 * under react-router-dom and reports page_view events to Google Analytics
 * and first-party privacy-safe telemetry.
 * Render this component inside your <Router> context.
 */
const AnalyticsTracker = () => {
  const location = useLocation();

  useEffect(() => {
    const cleanup = initTelemetryListeners();
    return cleanup;
  }, []);

  useEffect(() => {
    // React Router's useLocation().pathname resolves the sub-route 
    // even under HashRouter (e.g., '/business' or '/rishta')
    const virtualPath = location.pathname + location.search;
    
    // Set a slight timeout to ensure page title is updated by React before logging
    const timer = setTimeout(() => {
      trackPageView(virtualPath, document.title);
      trackTelemetry('page_view', { path: virtualPath });
    }, 100);

    return () => clearTimeout(timer);
  }, [location]);

  return null;
};

export default AnalyticsTracker;
