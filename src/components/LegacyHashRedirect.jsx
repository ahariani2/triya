import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveLegacyHashRedirect } from '../utils/legacyHash';

/**
 * Redirects legacy `#/...` URLs (such as `#/business`, `#/rishta`, `#/browse`)
 * to clean BrowserRouter paths on initial load and on `hashchange`.
 */
function LegacyHashRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const syncLegacyHash = () => {
      const target = resolveLegacyHashRedirect(window.location.hash);
      if (target) {
        navigate(target, { replace: true });
      }
    };

    syncLegacyHash();
    window.addEventListener('hashchange', syncLegacyHash);
    return () => {
      window.removeEventListener('hashchange', syncLegacyHash);
    };
  }, [navigate]);

  return null;
}

export default LegacyHashRedirect;
