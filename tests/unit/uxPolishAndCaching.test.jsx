import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import { ProductDocSchema } from '../../shared/schemas/product.js';
import {
  adaptProductDocForStorefront,
  fetchActiveCatalog,
  getCatalogApiUrl,
} from '../../src/services/catalogService.js';
import {
  CATALOG_CACHE_CONTROL,
  handleGetCatalog,
} from '../../functions/ecommerce/getCatalog.js';
import SupportIssueModal from '../../src/components/prototype/SupportIssueModal.jsx';
import { matchSupportFaqTopic } from '../../src/components/prototype/supportFaqTopics.js';
import FaqPage from '../../src/pages/FaqPage.jsx';
import Navbar from '../../src/components/Navbar.jsx';
import BrowseHome from '../../src/pages/BrowseHome.jsx';
import OrderLookupPrototype from '../../src/pages/OrderLookupPrototype.jsx';
import { addToCart, clearCart } from '../../src/utils/prototypeStore.js';

describe('UX Polish & Caching Sprint', () => {
  beforeEach(() => {
    clearCart();
  });

  it('exposes full images array, variant mediaId, and digital-only metadata from adaptProductDocForStorefront', () => {
    const ringDoc = ProductDocSchema.parse(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-RING')
    );
    const ringUi = adaptProductDocForStorefront(ringDoc);
    expect(ringUi.images).toHaveLength(2);
    expect(ringUi.images[0]).toMatchObject({ id: 'm-ring-gold', isPrimary: true });
    expect(ringUi.variants[1].mediaId).toBe('m-ring-silver');

    const digitalDoc = ProductDocSchema.parse(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-DIGI-DESI')
    );
    const digitalUi = adaptProductDocForStorefront(digitalDoc);
    expect(digitalUi.directCheckoutEnabled).toBe(false);
    expect(digitalUi.isDigitalOnly).toBe(true);
    expect(digitalUi.displayPriceCents).toBeNull();
  });

  it('does not show $0.00 for marketplace-only digital listing on card or modal, and uses 2-col mobile grid', () => {
    render(
      <MemoryRouter initialEntries={['/browse']}>
        <BrowseHome />
      </MemoryRouter>
    );

    const grid = screen.getByTestId('product-grid');
    expect(grid.className).toContain('grid-cols-2');
    expect(grid.className).toContain('lg:grid-cols-4');

    // Never display $0.00 anywhere on storefront
    expect(screen.queryByText('$0.00')).toBeNull();
    expect(screen.getByText('Digital on Etsy')).toBeInTheDocument();

    // Open marketplace-only digital modal -> shows "See price on Etsy" instead of $0.00
    fireEvent.click(screen.getByText(/DIY Desi Wedding Photobooth Props/i));
    expect(screen.getByText('See price on Etsy')).toBeInTheDocument();
    expect(screen.queryByText('$0.00')).toBeNull();
  });

  it('supports swipeable multi-image product gallery with arrows, thumbnails, and variant sync', () => {
    render(
      <MemoryRouter initialEntries={['/browse']}>
        <BrowseHome />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText(/Glitter Diamond Ring Confetti/i));
    const gallery = screen.getByTestId('product-modal-gallery');
    const thumbnails = screen.getByTestId('product-modal-thumbnails');
    expect(thumbnails.querySelectorAll('button')).toHaveLength(2);

    const mainImg = gallery.querySelector('img');
    const firstSrc = mainImg.getAttribute('src');

    // Next arrow advances image
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(gallery.querySelector('img').getAttribute('src')).not.toBe(firstSrc);

    // Swipe right returns to first image
    fireEvent.touchStart(gallery, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(gallery, { changedTouches: [{ clientX: 200, clientY: 105 }] });
    expect(gallery.querySelector('img').getAttribute('src')).toBe(firstSrc);

    // Vertical scroll gesture with minor horizontal drift does NOT trigger image swipe
    fireEvent.touchStart(gallery, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(gallery, { changedTouches: [{ clientX: 150, clientY: 220 }] });
    expect(gallery.querySelector('img').getAttribute('src')).toBe(firstSrc);

    // Clicking variant swatch with linked mediaId jumps carousel to that image
    fireEvent.click(screen.getByRole('button', { name: /Glitter Silver/i }));
    expect(gallery.querySelector('img').getAttribute('src')).not.toBe(firstSrc);
  });

  it('opens bag drawer when mounting /browse?bag=1', () => {
    render(
      <MemoryRouter initialEntries={['/browse?bag=1']}>
        <BrowseHome />
      </MemoryRouter>
    );
    expect(screen.getByText(/Your Bag \(0\)/i)).toBeInTheDocument();
  });

  it('deflects common support topics with instant FAQ answer before revealing contact form', () => {
    expect(matchSupportFaqTopic({ queryText: 'Do you ship to Canada?' })?.id).toBe('international');
    expect(matchSupportFaqTopic({ queryText: '501(c)(3) tax exempt 01-339' })?.id).toBe('nonprofit');

    render(
      <MemoryRouter>
        <SupportIssueModal isOpen onClose={vi.fn()} />
      </MemoryRouter>
    );

    // Selecting International shipping hides contact form and shows instant FAQ answer
    fireEvent.click(screen.getByRole('button', { name: 'International shipping' }));
    expect(screen.getByTestId('support-instant-faq')).toBeInTheDocument();
    expect(screen.getByText(/Visit our Etsy Shop/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Send message to Trisha/i)).toBeNull();

    // Clicking "I still need help -> Contact us" reveals the contact form
    fireEvent.click(screen.getByRole('button', { name: /I still need help/i }));
    expect(screen.getByLabelText(/Send message to Trisha/i)).toBeInTheDocument();
  });

  it('displays Nonprofit (501(c)(3)) Tax Exemption FAQ on /faq with accurate TX wording', () => {
    render(
      <MemoryRouter initialEntries={['/faq']}>
        <FaqPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Nonprofit \(501\(c\)\(3\)\) Tax Exemption/i)).toBeInTheDocument();
    expect(screen.getByText(/Form 01-339/i)).toBeInTheDocument();
    expect(screen.getByText(/Orders shipped outside Texas/i)).toBeInTheDocument();
    expect(screen.queryByText(/already pay \$0 sales tax/i)).toBeNull();
  });

  it('renders Shop Retail link and live Bag count on B2B Navbar', () => {
    addToCart({ sku: 'TR-CONF-GRAD', variantId: 'default', quantity: 2 });

    render(
      <MemoryRouter initialEntries={['/business']}>
        <Navbar />
      </MemoryRouter>
    );

    const shopLinks = screen.getAllByRole('link', { name: /Shop Retail/i });
    expect(shopLinks.length).toBeGreaterThanOrEqual(1);
    expect(shopLinks[0].getAttribute('href')).toBe('/browse');

    const bagLinks = screen.getAllByRole('link', { name: /View shopping bag \(2 items\)/i });
    expect(bagLinks.length).toBeGreaterThanOrEqual(1);
    expect(bagLinks[0].getAttribute('href')).toBe('/browse?bag=1');
  });

  it('renders connected order status timeline on /order/lookup', () => {
    render(
      <MemoryRouter initialEntries={['/order/lookup']}>
        <OrderLookupPrototype />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /ord_TR260415B/i }));
    const timeline = screen.getByTestId('order-status-timeline');
    expect(timeline).toBeInTheDocument();
    expect(timeline).toHaveTextContent('Order Placed');
    expect(timeline).toHaveTextContent('In Production');
    expect(timeline).toHaveTextContent('Shipped');
    expect(timeline).toHaveTextContent('Delivered');
  });

  it('does not generate fallback USPS link for OTHER carrier with null trackingUrl and masks gift local order city/state', () => {
    window.localStorage.setItem(
      'triya_prototype_orders_v2',
      JSON.stringify([
        {
          orderId: '2648192099',
          createdAt: '2026-12-14T12:00:00Z',
          paymentStatus: 'paid',
          fulfillmentStatus: 'shipped',
          customerName: 'Secret Sender',
          customerEmail: 'gift@example.com',
          isGift: true,
          shippingAddress: {
            line1: '99 Private Ln',
            city: 'Seattle',
            state: 'WA',
            postalCode: '98101',
            country: 'US',
          },
          items: [
            {
              lineKey: 'item-1',
              sku: 'TR-CONF-GRAD',
              title: 'Grad Confetti',
              imageUrl: '/img.jpg',
              variantLabel: 'Default',
              quantity: 1,
              lineTotalCents: 1500,
            },
          ],
          subtotalCents: 1500,
          shippingCents: 499,
          taxCents: 120,
          grandTotalCents: 2119,
          trackingInfo: {
            carrier: 'OTHER',
            trackingNumber: 'COURIER-9911',
            trackingUrl: null,
          },
          fulfillmentEvents: [
            { type: 'PAID', timestamp: '2026-12-14T12:00:00Z' },
          ],
        },
      ])
    );

    render(
      <MemoryRouter initialEntries={['/order/lookup?orderId=2648192099&email=gift@example.com']}>
        <OrderLookupPrototype />
      </MemoryRouter>
    );

    expect(screen.getByText('Tracking #: COURIER-9911')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Track Package/i })).toBeNull();
    expect(document.querySelector('a[href*="tools.usps.com"]')).toBeNull();
    expect(screen.getByText(/Gift recipient \(hidden for privacy\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/Seattle, WA/i)).toBeNull();
  });

  it('serves CDN-cached sorted active products from handleGetCatalog and wires catalogService /api/catalog', async () => {
    const limitSpy = vi.fn();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const fakeDocs = [
      {
        id: SEED_CATALOG_PRODUCTS[2].sku,
        data: () => ({ ...SEED_CATALOG_PRODUCTS[2] }),
      },
      {
        id: SEED_CATALOG_PRODUCTS[0].sku,
        data: () => ({ ...SEED_CATALOG_PRODUCTS[0] }),
      },
      {
        id: 'TR-INACTIVE',
        data: () => ({ ...SEED_CATALOG_PRODUCTS[1], sku: 'TR-INACTIVE', active: false }),
      },
      {
        id: 'TR-BROKEN',
        data: () => ({ active: true, title: 'Broken Product Missing Fields' }),
      },
    ];

    const fakeDb = {
      collection: () => ({
        where: () => ({
          limit: (n) => {
            limitSpy(n);
            return {
              get: async () => ({ docs: fakeDocs }),
            };
          },
        }),
      }),
    };

    const res = await handleGetCatalog({ db: fakeDb });
    expect(limitSpy).toHaveBeenCalledWith(200);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toBe(
      'public, max-age=300, s-maxage=600, stale-while-revalidate=60'
    );
    expect(res.headers['Cache-Control']).toBe(CATALOG_CACHE_CONTROL);
    expect(res.body.products).toHaveLength(2);
    // featuredRank 1 (TR-CONF-NAME) comes before featuredRank 3 (TR-CONF-AGE)
    expect(res.body.products[0].sku).toBe('TR-CONF-NAME');
    expect(res.body.products[1].sku).toBe('TR-CONF-AGE');
    warnSpy.mockRestore();

    // Production catalogService always uses /api/catalog even if VITE_FUNCTIONS_BASE_URL is set
    expect(
      getCatalogApiUrl({
        VITE_FUNCTIONS_BASE_URL: 'https://us-central1-triya-designs.cloudfunctions.net',
        VITE_USE_EMULATORS: 'false',
      })
    ).toBe('/api/catalog');
    expect(
      getCatalogApiUrl({
        VITE_FUNCTIONS_BASE_URL: 'http://127.0.0.1:5001/triya-designs/us-central1',
        VITE_USE_EMULATORS: 'true',
      })
    ).toBe('http://127.0.0.1:5001/triya-designs/us-central1/getCatalog');

    // Verify catalogService fetches /api/catalog when useLiveApi is true
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => res.body,
    });
    const liveResult = await fetchActiveCatalog({
      firestoreDb: null,
      useLiveApi: true,
      fetchImpl: fetchMock,
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/catalog', {
      headers: { Accept: 'application/json' },
    });
    expect(liveResult.source).toBe('api_catalog');
    expect(liveResult.products).toHaveLength(2);

    // Graceful fallback when /api/catalog fails
    const failingFetch = vi.fn().mockRejectedValue(new Error('Network down'));
    const fallbackResult = await fetchActiveCatalog({
      firestoreDb: null,
      useLiveApi: true,
      fetchImpl: failingFetch,
    });
    expect(fallbackResult.source).toBe('fallback');
    expect(fallbackResult.products).toHaveLength(8);
  });
});
