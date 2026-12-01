import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import LegacyHashRedirect from '../../src/components/LegacyHashRedirect';
import { resolveLegacyHashRedirect } from '../../src/utils/legacyHash';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="loc">{`${location.pathname}${location.search}`}</div>;
}

describe('LegacyHashRedirect (BrowserRouter migration)', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('resolves legacy #/... routes and ignores normal anchors or protocol-relative hashes', () => {
    expect(resolveLegacyHashRedirect('#/business')).toBe('/business');
    expect(resolveLegacyHashRedirect('#/rishta')).toBe('/rishta');
    expect(resolveLegacyHashRedirect('#/browse?tag=Confetti')).toBe('/browse?tag=Confetti');
    expect(resolveLegacyHashRedirect('#/')).toBe('/');

    expect(resolveLegacyHashRedirect('#contact')).toBeNull();
    expect(resolveLegacyHashRedirect('')).toBeNull();
    expect(resolveLegacyHashRedirect('#//evil.com')).toBeNull();
    expect(resolveLegacyHashRedirect(null)).toBeNull();
  });

  it('redirects legacy #/business on mount inside BrowserRouter/MemoryRouter', async () => {
    window.location.hash = '#/business';

    render(
      <MemoryRouter initialEntries={['/']}>
        <LegacyHashRedirect />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/business');
    });
  });

  it('redirects when hashchange fires for legacy #/rishta and #/browse links', async () => {
    window.location.hash = '';

    render(
      <MemoryRouter initialEntries={['/']}>
        <LegacyHashRedirect />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('loc')).toHaveTextContent('/');

    window.location.hash = '#/rishta';
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/rishta');
    });

    window.location.hash = '#/browse';
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/browse');
    });
  });
});
