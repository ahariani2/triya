import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import OrderSuccess from '../../src/pages/OrderSuccess';
import { createSimulatedOrder, resetPrototypeStore } from '../../src/utils/prototypeStore';

describe('OrderSuccess (/order/success)', () => {
  it('polls confirming -> confirmed, renders sanitized receipt, and scrubs personalizationNote from localStorage', async () => {
    window.localStorage.setItem('triya_personalization_draft', 'Secret Custom Name');

    const fetchSummary = vi
      .fn()
      .mockResolvedValueOnce({ statusCode: 200, body: { status: 'confirming' } })
      .mockResolvedValueOnce({
        statusCode: 200,
        body: {
          status: 'confirmed',
          orderNumber: 'TR-26-K7M9P2',
          customerFirstName: 'Ananya',
          shippingCity: 'Austin',
          shippingState: 'TX',
          subtotalCents: 4200,
          shippingCents: 0,
          taxCents: 347,
          grandTotalCents: 4547,
          items: [
            {
              sku: 'TR-CONF-NAME',
              title: 'Custom Name Confetti',
              variantLabel: '100 Pieces',
              quantity: 2,
              lineTotalCents: 4200,
            },
          ],
        },
      });

    render(
      <MemoryRouter initialEntries={['/order/success?session_id=cs_test_123']}>
        <Routes>
          <Route
            path="/order/success"
            element={<OrderSuccess fetchSummary={fetchSummary} pollIntervalMs={10} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Confirming your order/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Thank you, Ananya!/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/TR-26-K7M9P2/)).toBeInTheDocument();
    expect(screen.getByText(/Austin, TX/)).toBeInTheDocument();
    expect(screen.getByText(/Estimated \(not guaranteed\); excludes US holidays/i)).toBeInTheDocument();
    expect(window.localStorage.getItem('triya_personalization_draft')).toBeNull();
  });

  it('handles 410 Gone expired receipt link with Order Lookup fallback', async () => {
    const fetchSummary = vi.fn().mockResolvedValueOnce({
      statusCode: 410,
      body: { status: 'expired' },
    });

    render(
      <MemoryRouter initialEntries={['/order/success?session_id=cs_expired']}>
        <Routes>
          <Route
            path="/order/success"
            element={<OrderSuccess fetchSummary={fetchSummary} pollIntervalMs={10} />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Receipt link expired/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /Go to Order Lookup/i })).toBeInTheDocument();
  });

  it('loads matching local simulated order from prototypeStore by stripeSessionId', async () => {
    resetPrototypeStore();
    const order = createSimulatedOrder({
      customerName: 'Priya Nair',
      customerEmail: 'priya.nair@example.com',
      shippingAddress: {
        line1: '412 Maple Ridge Ave',
        line2: 'Apt 2A',
        city: 'Seattle',
        state: 'WA',
        postalCode: '98101',
        country: 'US',
      },
      cart: [{ sku: 'TR-CONF-GRAD', variantId: null, quantity: 1, personalizationNote: '' }],
    });

    render(
      <MemoryRouter
        initialEntries={[`/order/success?session_id=${encodeURIComponent(order.stripeSessionId)}`]}
      >
        <Routes>
          <Route path="/order/success" element={<OrderSuccess pollIntervalMs={10} />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Thank you, Priya!/i)).toBeInTheDocument();
    });
    expect(screen.getByText(new RegExp(order.orderId))).toBeInTheDocument();
    expect(screen.getByText(/Seattle, WA/)).toBeInTheDocument();
    expect(screen.queryByText(/412 Maple Ridge Ave/)).not.toBeInTheDocument();
  });
});
