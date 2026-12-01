/**
 * Resolve a legacy HashRouter fragment (e.g. `#/business`, `#/rishta`, `#/browse?tag=Confetti`)
 * into a clean BrowserRouter path. Returns `null` for normal in-page anchors (`#contact`)
 * or unsafe protocol-relative targets (`#//evil.com`).
 */
export function resolveLegacyHashRedirect(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#/')) {
    return null;
  }
  const target = hash.slice(1); // strip leading '#'
  if (target.startsWith('//')) {
    return null;
  }
  return target;
}
