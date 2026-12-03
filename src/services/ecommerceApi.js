export function isLiveBackendEnabled() {
  return (
    import.meta.env.VITE_STRIPE_CHECKOUT_ENABLED === 'true' &&
    import.meta.env.VITE_USE_SIMULATED_CHECKOUT !== 'true'
  );
}

function buildApiUrl(endpoint) {
  const baseUrl = (import.meta.env.VITE_FUNCTIONS_BASE_URL || '').trim();
  if (baseUrl) {
    return `${baseUrl.replace(/\/$/, '')}/${endpoint}`;
  }
  return `/api/${endpoint}`;
}

export async function createCheckoutSession({
  items,
  gift,
  policyVersion,
  fetchImpl = fetch,
}) {
  const normalizedItems = (items || []).map((item) => {
    const cleanNote = (item.personalizationNote || '').trim();
    return {
      sku: item.sku,
      variantId: item.variantId || 'default',
      quantity: Number(item.quantity) || 1,
      ...(cleanNote ? { personalizationNote: cleanNote } : {}),
    };
  });

  const res = await fetchImpl(buildApiUrl('createCheckoutSession'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: normalizedItems,
      ...(gift ? { gift } : {}),
      ...(policyVersion ? { policyVersion } : {}),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to start checkout session.');
  }
  return data;
}

export async function getOrderSummary(sessionId, fetchImpl = fetch) {
  const url = `${buildApiUrl('getOrderSummary')}?session_id=${encodeURIComponent(sessionId)}`;
  const res = await fetchImpl(url, { referrerPolicy: 'no-referrer' });
  const data = await res.json().catch(() => ({}));
  return { statusCode: res.status, body: data };
}

export async function lookupOrder({ orderNumber, email }, fetchImpl = fetch) {
  const res = await fetchImpl(buildApiUrl('lookupOrder'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderNumber, email }),
  });
  const data = await res.json().catch(() => ({}));
  return { statusCode: res.status, body: data };
}

export async function submitSupportIssue(
  { email = '', message, diagnostics },
  fetchImpl = fetch
) {
  const res = await fetchImpl(buildApiUrl('submitSupportIssue'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(email ? { email } : {}),
      message,
      ...(diagnostics ? { diagnostics } : {}),
    }),
  });
  const data = await res.json().catch(() => ({}));
  return { statusCode: res.status, body: data };
}
