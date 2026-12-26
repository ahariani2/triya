import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  X,
  Trash2,
  Plus,
  Minus,
  Search,
  ArrowUpDown,
  ExternalLink,
  Truck,
  Tag,
  Check,
  LifeBuoy,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';
import SimulatedStripeCheckout from '../components/prototype/SimulatedStripeCheckout';
import SupportIssueModal from '../components/prototype/SupportIssueModal';
import {
  formatCents,
  getProductVariant,
  getProductUnitPriceCents,
} from '../data/prototypeCatalog';
import {
  adaptProductDocForStorefront,
  fetchActiveCatalog,
  getFallbackCatalogProducts,
} from '../services/catalogService';
import {
  FREE_SHIPPING_THRESHOLD_CENTS,
  PROTOTYPE_UPDATED_EVENT,
  getCart,
  addToCart,
  updateCartItemQty,
  removeCartItem,
  calculateCartTotals,
} from '../utils/prototypeStore';
import { trackEvent } from '../utils/analytics';
import {
  createCheckoutSession,
  isLiveBackendEnabled,
} from '../services/ecommerceApi';

const MARKETPLACE_LABELS = {
  etsy: 'Etsy',
  amazon: 'Amazon',
  michaels: 'Michaels',
};

function getInventoryPill(product) {
  if (!product.directCheckoutEnabled || product.inventoryType === 'marketplace_only') {
    return null;
  }
  switch (product.inventoryType) {
    case 'in_stock':
      return {
        label: 'In Stock',
        className: 'bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2]',
      };
    case 'low_stock':
      return {
        label: `Only ${product.stockCount ?? 3} left`,
        className: 'bg-[#FBEAE5] text-[#8F3D29] border border-[#E5B8AA]',
      };
    case 'made_to_order':
      return {
        label: 'Made to Order',
        className: 'bg-[#F5EFE6] text-[#3B2A22] border border-[#D4C3B0]',
      };
    default:
      return null;
  }
}

function getMarketplacePriceLabel(product, { context = 'card' } = {}) {
  if (typeof product?.displayPriceCents === 'number' && product.displayPriceCents > 0) {
    return formatCents(product.displayPriceCents);
  }
  if (context === 'modal') {
    return 'See price on Etsy';
  }
  return product?.isDigitalOnly ? 'Digital on Etsy' : 'See price on Etsy';
}

function BrowseHome() {
  const [catalogProducts, setCatalogProducts] = useState(() =>
    getFallbackCatalogProducts().map(adaptProductDocForStorefront)
  );
  const [selectedTag, setSelectedTag] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('popular');

  const [cart, setCart] = useState(() => getCart());
  const [searchParams, setSearchParams] = useSearchParams();
  const [isCartOpen, setIsCartOpen] = useState(() => searchParams.get('bag') === '1');
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [recentlyAddedSku, setRecentlyAddedSku] = useState(null);

  // Support modal state
  const [supportModalState, setSupportModalState] = useState({
    isOpen: false,
    defaultContext: 'Storefront',
  });

  // Product detail modal state
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const touchStartRef = useRef(null);
  const [personalizationNote, setPersonalizationNote] = useState('');
  const [modalQty, setModalQty] = useState(1);

  useEffect(() => {
    let active = true;
    fetchActiveCatalog().then(({ products }) => {
      if (active && Array.isArray(products) && products.length > 0) {
        setCatalogProducts(products.map(adaptProductDocForStorefront));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncCart = () => setCart(getCart());
    window.addEventListener(PROTOTYPE_UPDATED_EVENT, syncCart);
    window.addEventListener('storage', syncCart);
    return () => {
      window.removeEventListener(PROTOTYPE_UPDATED_EVENT, syncCart);
      window.removeEventListener('storage', syncCart);
    };
  }, []);

  useEffect(() => {
    if (searchParams.get('bag') === '1') {
      setIsCartOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('bag');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const allTags = useMemo(() => {
    const list = ['All'];
    catalogProducts.forEach((item) => {
      (item.tags || []).forEach((tag) => {
        if (tag && !list.includes(tag)) {
          list.push(tag);
        }
      });
    });
    return list;
  }, [catalogProducts]);

  const filteredProducts = useMemo(() => {
    let result = [...catalogProducts];

    if (selectedTag !== 'All') {
      result = result.filter((item) => (item.tags || []).includes(selectedTag));
    }

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          (item.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'price_asc') {
      result.sort((a, b) => a.priceCents - b.priceCents);
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => b.priceCents - a.priceCents);
    } else if (sortBy === 'az') {
      result.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      result.sort((a, b) => (b.l52Sales || 0) - (a.l52Sales || 0));
    }

    return result;
  }, [catalogProducts, selectedTag, searchQuery, sortBy]);

  const totals = useMemo(() => calculateCartTotals(cart), [cart]);

  const freeShippingProgressPct = Math.min(
    100,
    Math.round((totals.subtotalCents / FREE_SHIPPING_THRESHOLD_CENTS) * 100)
  );

  const openSupportModal = (defaultContext) => {
    setSupportModalState({ isOpen: true, defaultContext });
  };

  const openProductModal = (product) => {
    const firstVariant =
      product.variants && product.variants.length > 0 ? product.variants[0] : null;
    const productImages =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images
        : product.imageUrl
          ? [{ id: 'primary', url: product.imageUrl, alt: product.title, isPrimary: true }]
          : [];
    let initialIndex = 0;
    if (firstVariant?.mediaId) {
      const idx = productImages.findIndex((img) => img.id === firstVariant.mediaId);
      if (idx >= 0) initialIndex = idx;
    } else {
      const primaryIdx = productImages.findIndex((img) => img.isPrimary);
      if (primaryIdx >= 0) initialIndex = primaryIdx;
    }

    setSelectedProduct(product);
    setSelectedVariantId(firstVariant ? firstVariant.id : null);
    setActiveImageIndex(initialIndex);
    setPersonalizationNote('');
    setModalQty(1);
    trackEvent('view_item', {
      item_id: product.sku,
      item_name: product.title,
      price: product.priceCents / 100,
      item_category: (product.tags || []).join(', '),
    });
  };

  const handleQuickAddToBag = (product) => {
    if (product.personalizationRequired) {
      openProductModal(product);
      return;
    }
    const defaultVariantId =
      product.variants && product.variants.length > 0 ? product.variants[0].id : null;
    addToCart({
      sku: product.sku,
      variantId: defaultVariantId,
      quantity: 1,
      personalizationNote: '',
    });
    trackEvent('add_to_cart', {
      item_id: product.sku,
      item_name: product.title,
      price: getProductUnitPriceCents(product, defaultVariantId) / 100,
      quantity: 1,
    });
    setRecentlyAddedSku(product.sku);
    setTimeout(() => {
      setRecentlyAddedSku((current) => (current === product.sku ? null : current));
    }, 1400);
    setIsCartOpen(true);
  };

  const isMissingRequiredPersonalization = Boolean(
    selectedProduct?.personalizationRequired && personalizationNote.trim().length === 0
  );

  const handleModalAddToBag = () => {
    if (!selectedProduct || !selectedProduct.directCheckoutEnabled) return;
    if (selectedProduct.personalizationRequired && personalizationNote.trim().length === 0) {
      return;
    }
    addToCart({
      sku: selectedProduct.sku,
      variantId: selectedVariantId,
      quantity: modalQty,
      personalizationNote,
    });
    trackEvent('add_to_cart', {
      item_id: selectedProduct.sku,
      item_name: selectedProduct.title,
      price: getProductUnitPriceCents(selectedProduct, selectedVariantId) / 100,
      quantity: modalQty,
    });
    setSelectedProduct(null);
    setIsCartOpen(true);
  };

  const handleStartCheckout = async () => {
    setCheckoutError('');
    if (!isLiveBackendEnabled()) {
      setIsCartOpen(false);
      setIsCheckoutOpen(true);
      return;
    }

    setIsCheckingOut(true);
    try {
      const session = await createCheckoutSession({ items: cart });
      if (!session?.checkoutUrl) {
        throw new Error('Stripe did not return a checkout URL.');
      }
      window.location.assign(session.checkoutUrl);
    } catch (err) {
      setCheckoutError(err?.message || 'Unable to start checkout right now. Please try again.');
      setIsCheckingOut(false);
    }
  };

  const modalImages = useMemo(() => {
    if (!selectedProduct) return [];
    if (Array.isArray(selectedProduct.images) && selectedProduct.images.length > 0) {
      return selectedProduct.images;
    }
    return selectedProduct.imageUrl
      ? [{ id: 'primary', url: selectedProduct.imageUrl, alt: selectedProduct.title, isPrimary: true }]
      : [];
  }, [selectedProduct]);

  const handleSelectVariant = (variant) => {
    setSelectedVariantId(variant.id);
    if (modalImages.length > 0) {
      let targetIdx = -1;
      if (variant.mediaId) {
        targetIdx = modalImages.findIndex((img) => img.id === variant.mediaId);
      }
      if (targetIdx < 0 && variant.imageUrl) {
        targetIdx = modalImages.findIndex((img) => img.url === variant.imageUrl);
      }
      if (targetIdx >= 0) {
        setActiveImageIndex(targetIdx);
      }
    }
  };

  const handlePrevImage = () => {
    if (modalImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + modalImages.length) % modalImages.length);
  };

  const handleNextImage = () => {
    if (modalImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % modalImages.length);
  };

  const handleGalleryTouchStart = (e) => {
    const touch = e.touches?.[0] ?? e.changedTouches?.[0] ?? null;
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY ?? 0,
    };
  };

  const handleGalleryTouchEnd = (e) => {
    if (!touchStartRef.current || modalImages.length <= 1) return;
    const touch = e.changedTouches?.[0] ?? null;
    if (!touch || typeof touch.clientX !== 'number') {
      touchStartRef.current = null;
      return;
    }
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = (touch.clientY ?? touchStartRef.current.y) - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(deltaX) >= 40 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      if (deltaX < 0) {
        handleNextImage();
      } else {
        handlePrevImage();
      }
    }
  };

  const selectedModalVariant = selectedProduct
    ? getProductVariant(selectedProduct, selectedVariantId)
    : null;
  const activeModalImage =
    modalImages[activeImageIndex] ||
    modalImages[0] ||
    (selectedProduct
      ? {
          id: 'fallback',
          url: (selectedModalVariant && selectedModalVariant.imageUrl) || selectedProduct.imageUrl,
          alt: selectedProduct.title,
        }
      : null);
  const activeModalImageUrl = activeModalImage?.url || '';
  const modalUnitPriceCents = selectedProduct
    ? getProductUnitPriceCents(selectedProduct, selectedVariantId)
    : 0;

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF9] text-[#2B201D]">
      <RetailNavbar
        positionClass="sticky top-0 z-40 bg-[#FDFBF9]/95 backdrop-blur-md border-b border-[#E9DEC4]/60"
        bagCount={totals.itemCount}
        onOpenBag={() => setIsCartOpen(true)}
      />

      {/* Floating Shopping Bag Trigger */}
      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        aria-label="Open shopping bag"
        className="fixed bottom-6 right-6 z-40 bg-[#B8725C] hover:bg-[#AA6767] text-white p-4 rounded-full shadow-2xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center border border-white/20"
      >
        <ShoppingBag className="w-6 h-6" />
        {totals.itemCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-[#3B2A22] border-2 border-white text-white text-[10px] font-bold w-6 h-6 rounded-full flex items-center justify-center">
            {totals.itemCount}
          </span>
        )}
      </button>

      <main className="flex-grow pt-0 pb-16">
        {/* Storefront Editorial Header */}
        <section className="py-12 bg-[#F4ECE1]/45 border-b border-[#E9DEC4] px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#9A533E]">
            Handcrafted Boutique
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide mt-2">
            Triya Designs Shop
          </h1>
          <p className="text-xs sm:text-sm text-[#2B201D]/80 font-light max-w-xl mx-auto mt-2.5 leading-relaxed">
            Custom hand-lettered confetti, minimalist home decals, and handcrafted Rakhis made in small batches. Free US shipping on orders $35+.
          </p>
          <p className="text-[11px] sm:text-xs text-[#3B2A22]/75 max-w-xl mx-auto mt-2">
            Direct checkout currently ships to the US only — international shoppers can order via{' '}
            <a
              href="https://triyadesigns.etsy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#9A533E] hover:text-[#B8725C] font-medium underline underline-offset-2 inline-flex items-center gap-0.5"
            >
              <span>our Etsy shop</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            .
          </p>
          <div className="mt-4 flex items-center justify-center gap-4 text-xs">
            <Link
              to="/order/lookup"
              className="text-[#3B2A22] hover:text-[#B8725C] font-medium underline underline-offset-4"
            >
              Already ordered? Track your package →
            </Link>
          </div>
        </section>

        {/* Search, Sort & Filter HUD */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
          <div className="flex flex-col gap-5 bg-white p-5 sm:p-6 rounded-2xl border border-[#E9DEC4] shadow-sm mb-10">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Search */}
              <div className="relative md:col-span-8">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B8725C]" />
                <input
                  type="text"
                  placeholder="Search confetti, decals, Rakhis, graduation decor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-[#FDFBF9] border border-[#E9DEC4] rounded-full text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C] transition-all"
                />
              </div>

              {/* Sort */}
              <div className="relative md:col-span-4 flex items-center gap-2">
                <label
                  htmlFor="sort"
                  className="text-xs uppercase tracking-wider text-[#3B2A22] font-semibold flex-shrink-0 flex items-center gap-1"
                >
                  <ArrowUpDown className="w-3 h-3 text-[#B8725C]" /> Sort:
                </label>
                <select
                  id="sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full bg-[#FDFBF9] border border-[#E9DEC4] text-xs text-[#2B201D] rounded-full px-4 py-3 focus:outline-none focus:border-[#B8725C]"
                >
                  <option value="popular">Most Popular</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="az">A–Z Alphabetical</option>
                </select>
              </div>
            </div>

            {/* Category Tags */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setSelectedTag(tag);
                    trackEvent('shop_filter', { tag });
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                    selectedTag === tag
                      ? 'bg-[#B8725C] text-white border border-[#B8725C]'
                      : 'bg-[#FDFBF9] text-[#2B201D] border border-[#E9DEC4] hover:bg-[#F4ECE1]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="text-center py-20 bg-white border border-[#E9DEC4] rounded-2xl max-w-lg mx-auto">
              <span className="text-4xl">🛍️</span>
              <h3 className="text-lg font-serif text-[#B8725C] font-normal tracking-wide mt-4">
                No matching items found
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedTag('All');
                  setSearchQuery('');
                }}
                className="mt-4 px-5 py-2.5 bg-[#F5EFE6] text-[#3B2A22] border border-[#D4C3B0] rounded-full text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div
              data-testid="product-grid"
              className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"
            >
              {filteredProducts.map((product) => {
                const pill = getInventoryPill(product);
                const hasOptions =
                  (product.variants && product.variants.length > 0) ||
                  product.allowPersonalization;
                const hasPriceSpread =
                  product.variants &&
                  product.variants.some((v) => v.priceDeltaCents > 0);
                const marketplaceEntries = Object.entries(
                  product.marketplaceLinks || {}
                ).filter(([, url]) => Boolean(url));
                const isJustAdded = recentlyAddedSku === product.sku;

                return (
                  <div
                    key={product.sku}
                    onClick={() => openProductModal(product)}
                    className="group bg-white border border-[#E9DEC4] hover:shadow-xl hover:border-[#B8725C]/35 rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-square w-full overflow-hidden bg-[#FDFBF9] relative">
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {product.badge && (
                          <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 bg-[#9A533E] text-white text-[9px] sm:text-[10px] uppercase tracking-wider sm:tracking-widest px-2 sm:px-2.5 py-0.5 rounded-full font-semibold shadow-sm max-w-[65%] truncate">
                            {product.badge}
                          </span>
                        )}
                        {pill && (
                          <span
                            className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 text-[9px] sm:text-[10px] font-semibold px-2 sm:px-2.5 py-0.5 rounded-full ${pill.className}`}
                          >
                            {pill.label}
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 sm:p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-2.5">
                          <h3 className="font-sans font-normal text-xs sm:text-sm tracking-[0.01em] leading-snug text-[#2B201D] line-clamp-2 min-h-[2.1rem] sm:min-h-[2.4rem] group-hover:text-[#9A533E] transition-colors">
                            {product.title}
                          </h3>
                          <span className="font-sans font-medium text-xs sm:text-sm text-[#2B201D] whitespace-nowrap">
                            {product.directCheckoutEnabled ? (
                              <>
                                {hasPriceSpread ? 'From ' : ''}
                                {formatCents(product.priceCents)}
                              </>
                            ) : (
                              <span className="text-[#9A533E] text-[11px] sm:text-xs font-semibold">
                                {getMarketplacePriceLabel(product, { context: 'card' })}
                              </span>
                            )}
                          </span>
                        </div>

                        <p className="hidden sm:block text-xs text-[#2B201D]/75 font-light mt-1.5 line-clamp-1">
                          {product.subtitle}
                        </p>

                        <p className="text-[10px] sm:text-[11px] text-[#3B2A22]/75 font-medium mt-1 sm:mt-1.5 min-h-[15px] sm:min-h-[16px] truncate">
                          {product.leadTimeText || ''}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer Actions — uniform height across all cards so primary buttons align */}
                    <div
                      className="px-2.5 sm:px-4 pb-2.5 sm:pb-4 pt-2 sm:pt-2.5 border-t border-[#E9DEC4]/50 space-y-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {product.directCheckoutEnabled ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              hasOptions
                                ? openProductModal(product)
                                : handleQuickAddToBag(product)
                            }
                            className={`w-full min-h-[38px] sm:min-h-[40px] py-2 px-3 sm:px-4 text-[11px] sm:text-xs font-semibold uppercase tracking-wider rounded-full shadow-sm transition-colors inline-flex items-center justify-center gap-1.5 ${
                              isJustAdded
                                ? 'bg-[#1B4332] text-white'
                                : 'bg-[#B8725C] hover:bg-[#9A533E] text-white'
                            }`}
                          >
                            {isJustAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Added</span>
                              </>
                            ) : hasOptions ? (
                              <span>Choose Options</span>
                            ) : (
                              <span>Add to Bag</span>
                            )}
                          </button>

                          <div className="min-h-[20px] sm:min-h-[22px] flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] text-[#2B201D]/65">
                            {marketplaceEntries.length > 0 && (
                              <>
                                <span>Also on:</span>
                                {marketplaceEntries.map(([key, url], idx) => (
                                  <React.Fragment key={key}>
                                    {idx > 0 && <span>·</span>}
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="hover:text-[#B8725C] underline underline-offset-2 inline-flex items-center gap-0.5"
                                    >
                                      {MARKETPLACE_LABELS[key] || key}
                                    </a>
                                  </React.Fragment>
                                ))}
                              </>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-2">
                            {marketplaceEntries.map(([key, url]) => (
                              <a
                                key={key}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-h-[38px] sm:min-h-[40px] py-2 px-3 sm:px-4 bg-[#FDFBF9] hover:bg-[#F4ECE1] border border-[#D4C3B0] text-[#2B201D] text-[11px] sm:text-xs font-semibold uppercase tracking-wider rounded-full transition-colors inline-flex items-center justify-center gap-1.5"
                              >
                                <span>Shop on {MARKETPLACE_LABELS[key] || key}</span>
                                <span aria-hidden="true">→</span>
                              </a>
                            ))}
                          </div>
                          <div className="min-h-[20px] sm:min-h-[22px]" aria-hidden="true" />
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Subtle Storefront Help Bar */}
          <div className="mt-12 pt-6 border-t border-[#E9DEC4] flex flex-wrap items-center justify-between gap-4 text-xs text-[#2B201D]/70">
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/order/lookup"
                className="hover:text-[#B8725C] underline underline-offset-4 font-medium"
              >
                Track an existing order →
              </Link>
              <Link to="/faq" className="hover:text-[#B8725C] underline underline-offset-4">
                FAQ
              </Link>
              <Link to="/policies/returns" className="hover:text-[#B8725C] underline underline-offset-4">
                Shipping &amp; Returns
              </Link>
              <Link to="/policies/terms" className="hover:text-[#B8725C] underline underline-offset-4">
                Terms
              </Link>
              <Link to="/policies/privacy" className="hover:text-[#B8725C] underline underline-offset-4">
                Privacy
              </Link>
            </div>
            <button
              type="button"
              onClick={() => openSupportModal('Storefront')}
              className="inline-flex items-center gap-1.5 hover:text-[#B8725C] underline underline-offset-4 font-medium"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-[#B8725C]" />
              <span>Having issues? Tell us</span>
            </button>
          </div>
        </section>

        {/* --- Cart Drawer --- */}
        {isCartOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            <div className="absolute inset-0 overflow-hidden">
              <div
                onClick={() => setIsCartOpen(false)}
                className="absolute inset-0 bg-black/55 backdrop-blur-xs transition-opacity"
              />

              <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
                <div className="pointer-events-auto w-screen max-w-md bg-[#FDFBF9] border-l border-[#E9DEC4] shadow-2xl flex flex-col h-full">
                  {/* Drawer Header */}
                  <div className="px-6 py-5 border-b border-[#E9DEC4] bg-white flex items-center justify-between">
                    <h2 className="text-lg font-serif font-light text-[#B8725C] tracking-wide flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5" /> Your Bag ({totals.itemCount})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(false)}
                      className="p-1.5 rounded-full text-[#B8725C] hover:bg-[#F4ECE1] border border-[#E9DEC4]/60"
                      aria-label="Close bag"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Free Shipping Progress Bar */}
                  <div className="px-6 py-3.5 bg-[#F4ECE1]/60 border-b border-[#E9DEC4]">
                    <div className="flex items-center gap-2 text-xs text-[#2B201D] font-medium mb-2">
                      <Truck className="w-4 h-4 text-[#B8725C] flex-shrink-0" />
                      {totals.freeShippingRemainingCents === 0 && totals.subtotalCents > 0 ? (
                        <span className="text-[#1B4332] font-semibold">
                          You unlocked FREE US shipping!
                        </span>
                      ) : (
                        <span>
                          Add{' '}
                          <strong className="text-[#9A533E]">
                            {formatCents(totals.freeShippingRemainingCents)}
                          </strong>{' '}
                          more for FREE US shipping!
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 bg-[#E9DEC4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1B4332] transition-all duration-300 rounded-full"
                        style={{ width: `${freeShippingProgressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Cart Items */}
                  <div className="flex-1 overflow-y-auto px-6 py-4">
                    {totals.items.length === 0 ? (
                      <div className="text-center py-20">
                        <span className="text-4xl">🛍️</span>
                        <p className="text-sm font-serif text-[#B8725C] mt-4">
                          Your shopping bag is empty
                        </p>
                        <p className="text-xs text-[#2B201D]/70 font-light mt-1 px-4 leading-relaxed">
                          Add items from the shop to get started.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {totals.items.map((item) => (
                          <div
                            key={item.lineKey}
                            className="flex gap-3.5 p-3.5 bg-white rounded-2xl border border-[#E9DEC4]/80 shadow-xs relative"
                          >
                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#FDFBF9] border border-[#E9DEC4]/60 flex-shrink-0">
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div className="pr-6">
                                <h4 className="text-xs font-serif text-[#B8725C] font-semibold leading-snug">
                                  {item.title}
                                </h4>
                                {item.variantLabel && (
                                  <p className="text-[11px] text-[#2B201D]/65 mt-0.5">
                                    {item.variantLabel}
                                  </p>
                                )}
                                {item.personalizationNote && (
                                  <p className="text-[11px] text-[#3B2A22] bg-[#F5EFE6] border border-[#D4C3B0] px-2 py-0.5 rounded-md mt-1 inline-block break-words max-w-full">
                                    Note: “{item.personalizationNote}”
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center justify-between mt-3">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => updateCartItemQty(item.lineKey, -1)}
                                    className="p-1 rounded-md bg-[#FDFBF9] hover:bg-[#F4ECE1] border border-[#E9DEC4] text-[#B8725C]"
                                    aria-label="Decrease quantity"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs text-[#2B201D] font-semibold w-4 text-center">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartItemQty(item.lineKey, 1)}
                                    className="p-1 rounded-md bg-[#FDFBF9] hover:bg-[#F4ECE1] border border-[#E9DEC4] text-[#B8725C]"
                                    aria-label="Increase quantity"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>

                                <span className="text-xs font-semibold text-[#2B201D]">
                                  {formatCents(item.lineTotalCents)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeCartItem(item.lineKey)}
                              className="absolute top-3 right-3 text-[#2B201D]/40 hover:text-[#AA6767] transition-colors"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Cart Summary & Checkout CTA */}
                  {totals.items.length > 0 && (
                    <div className="border-t border-[#E9DEC4] bg-white px-6 py-5 space-y-4">
                      <div className="space-y-1.5 text-xs text-[#2B201D]/80">
                        <div className="flex justify-between">
                          <span>Subtotal</span>
                          <span className="font-semibold text-[#2B201D]">
                            {formatCents(totals.subtotalCents)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Estimated Shipping</span>
                          <span
                            className={
                              totals.shippingCents === 0
                                ? 'text-[#1B4332] font-semibold'
                                : 'font-semibold text-[#2B201D]'
                            }
                          >
                            {totals.shippingCents === 0
                              ? 'FREE'
                              : formatCents(totals.shippingCents)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-[#E9DEC4]/60 pt-2 text-sm font-serif font-bold text-[#B8725C]">
                          <span>Estimated Total</span>
                          <span>{formatCents(totals.subtotalCents + totals.shippingCents)}</span>
                        </div>
                        <p className="text-[11px] text-[#2B201D]/60">
                          Tax calculated at checkout.
                        </p>
                      </div>

                      {checkoutError && (
                        <div
                          role="alert"
                          className="p-3 rounded-xl bg-[#FDF2EE] border border-[#E2B9AA] text-[#8F3D29] text-xs leading-relaxed break-words"
                        >
                          {checkoutError}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleStartCheckout}
                        disabled={isCheckingOut}
                        className="w-full py-3.5 bg-[#B8725C] hover:bg-[#9A533E] disabled:opacity-60 text-white font-semibold text-xs uppercase tracking-widest rounded-full shadow-lg transition-all"
                      >
                        {isCheckingOut ? (
                          <Loader2 className="w-4 h-4 animate-spin mx-auto" aria-label="Loading checkout" />
                        ) : (
                          'Checkout'
                        )}
                      </button>

                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => openSupportModal('Shopping Bag')}
                          className="inline-flex items-center gap-1.5 text-[11px] text-[#2B201D]/60 hover:text-[#B8725C] underline underline-offset-2"
                        >
                          <LifeBuoy className="w-3 h-3" />
                          <span>Having issues with your bag?</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- Product Detail Modal --- */}
        {selectedProduct && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
            onClick={() => setSelectedProduct(null)}
          >
            <div
              className="bg-white rounded-3xl overflow-hidden border border-[#E9DEC4] shadow-2xl max-w-3xl w-full relative my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-[#FDFBF9] hover:bg-[#F4ECE1] text-[#B8725C] border border-[#E9DEC4] z-10"
                aria-label="Close product modal"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-5 bg-[#FDFBF9] flex flex-col items-center justify-center p-5 sm:p-6 border-b md:border-b-0 md:border-r border-[#E9DEC4]">
                  <div
                    className="relative w-full aspect-square max-h-[360px] select-none touch-pan-y"
                    onTouchStart={handleGalleryTouchStart}
                    onTouchEnd={handleGalleryTouchEnd}
                    data-testid="product-modal-gallery"
                  >
                    <img
                      key={activeModalImage?.id || activeImageIndex}
                      src={activeModalImageUrl}
                      alt={
                        activeModalImage?.alt &&
                        !activeModalImage.alt
                          .toLowerCase()
                          .includes((selectedProduct.title || '').toLowerCase())
                          ? `${selectedProduct.title} — ${activeModalImage.alt}`
                          : activeModalImage?.alt || selectedProduct.title
                      }
                      className="w-full h-full object-cover rounded-2xl border border-[#E9DEC4] shadow-sm transition-opacity duration-200"
                    />

                    {modalImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={handlePrevImage}
                          aria-label="Previous photo"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#2B201D] border border-[#E9DEC4] shadow-sm flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleNextImage}
                          aria-label="Next photo"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#2B201D] border border-[#E9DEC4] shadow-sm flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>

                        {/* Dot indicators */}
                        <div
                          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-xs"
                          role="tablist"
                          aria-label="Product photos"
                        >
                          {modalImages.map((img, idx) => (
                            <button
                              key={img.id || idx}
                              type="button"
                              role="tab"
                              aria-selected={idx === activeImageIndex}
                              aria-label={`View photo ${idx + 1} of ${modalImages.length}`}
                              onClick={() => setActiveImageIndex(idx)}
                              className={`h-1.5 rounded-full transition-all ${
                                idx === activeImageIndex
                                  ? 'w-4 bg-white'
                                  : 'w-1.5 bg-white/55 hover:bg-white/80'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Clickable Thumbnail Strip */}
                  {modalImages.length > 1 && (
                    <div
                      className="mt-3 flex items-center justify-center gap-2 overflow-x-auto max-w-full pb-0.5"
                      data-testid="product-modal-thumbnails"
                    >
                      {modalImages.map((img, idx) => {
                        const isActive = idx === activeImageIndex;
                        return (
                          <button
                            key={img.id || idx}
                            type="button"
                            onClick={() => setActiveImageIndex(idx)}
                            aria-label={`Select thumbnail ${idx + 1}`}
                            className={`w-12 h-12 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${
                              isActive
                                ? 'border-[#B8725C] ring-2 ring-[#B8725C]/25'
                                : 'border-[#E9DEC4] opacity-75 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={img.url}
                              alt={img.alt || `${selectedProduct.title} photo ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                  <div>
                    {(getInventoryPill(selectedProduct) || selectedProduct.badge) && (
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        {getInventoryPill(selectedProduct) && (
                          <span
                            className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                              getInventoryPill(selectedProduct).className
                            }`}
                          >
                            {getInventoryPill(selectedProduct).label}
                          </span>
                        )}
                        {selectedProduct.badge && (
                          <span className="bg-[#F5EFE6] text-[#3B2A22] border border-[#D4C3B0] text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full">
                            {selectedProduct.badge}
                          </span>
                        )}
                      </div>
                    )}

                    <h3 className="font-serif text-[#B8725C] text-xl sm:text-2xl font-light leading-snug">
                      {selectedProduct.title}
                    </h3>
                    <div className="flex items-baseline gap-3 mt-2">
                      {selectedProduct.directCheckoutEnabled ? (
                        <span className="font-serif font-bold text-xl text-[#2B201D]">
                          {formatCents(modalUnitPriceCents)}
                        </span>
                      ) : (
                        <span className="font-sans font-semibold text-base text-[#9A533E]">
                          {getMarketplacePriceLabel(selectedProduct, { context: 'modal' })}
                        </span>
                      )}
                      {selectedProduct.leadTimeText && (
                        <span className="text-xs text-[#3B2A22]/75">
                          {selectedProduct.leadTimeText}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#2B201D]/80 font-light mt-3 leading-relaxed">
                      {selectedProduct.subtitle}
                    </p>

                    {/* Variant Selector */}
                    {selectedProduct.variants && selectedProduct.variants.length > 0 && (
                      <div className="mt-5">
                        <span className="block text-[11px] uppercase tracking-wider text-[#3B2A22] font-semibold mb-2">
                          Select Option
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {selectedProduct.variants.map((variant) => {
                            const isSelected = selectedVariantId === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() => handleSelectVariant(variant)}
                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium border transition-all ${
                                  isSelected
                                    ? 'bg-[#B8725C] text-white border-[#B8725C] shadow-xs'
                                    : 'bg-[#FDFBF9] text-[#2B201D] border-[#E9DEC4] hover:bg-[#F4ECE1]'
                                }`}
                              >
                                {variant.swatchColor && (
                                  <span
                                    className="w-3 h-3 rounded-full border border-black/15 flex-shrink-0"
                                    style={{ backgroundColor: variant.swatchColor }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {variant.label}
                                  {variant.priceDeltaCents > 0 &&
                                    ` (+${formatCents(variant.priceDeltaCents)})`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Personalization Input */}
                    {selectedProduct.allowPersonalization && (
                      <div className="mt-5">
                        <label
                          htmlFor="personalization-note"
                          className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#3B2A22] font-semibold mb-1.5"
                        >
                          <Tag className="w-3.5 h-3.5 text-[#B8725C]" />
                          {selectedProduct.personalizationRequired ? (
                            <span>
                              Personalization (Required){' '}
                              <span className="text-[#9A533E]" aria-hidden="true">
                                *
                              </span>
                            </span>
                          ) : (
                            <span>Personalization Note (Optional)</span>
                          )}
                        </label>
                        {selectedProduct.personalizationPrompt && (
                          <p className="text-[11px] text-[#2B201D]/65 mb-2 leading-relaxed">
                            {selectedProduct.personalizationPrompt}
                          </p>
                        )}
                        <textarea
                          id="personalization-note"
                          rows={2}
                          maxLength={selectedProduct.personalizationMaxLength || 140}
                          required={Boolean(selectedProduct.personalizationRequired)}
                          aria-required={Boolean(selectedProduct.personalizationRequired)}
                          placeholder="Add engraving text, name, or gift message..."
                          value={personalizationNote}
                          onChange={(e) => setPersonalizationNote(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-[#FDFBF9] border border-[#E9DEC4] rounded-xl text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                        />
                        {isMissingRequiredPersonalization && (
                          <p className="text-[11px] text-[#9A533E] mt-1.5 font-medium">
                            Please enter your custom text above
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quantity + Add CTA + Marketplace Links */}
                  <div className="pt-4 border-t border-[#E9DEC4] space-y-4">
                    {selectedProduct.directCheckoutEnabled ? (
                      <>
                        <div className="flex items-center gap-3">
                          <div className="inline-flex items-center border border-[#E9DEC4] rounded-full bg-[#FDFBF9] px-2 py-1.5">
                            <button
                              type="button"
                              onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                              className="p-1.5 text-[#B8725C] hover:bg-[#F4ECE1] rounded-full"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold text-[#2B201D]">
                              {modalQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setModalQty((q) => q + 1)}
                              className="p-1.5 text-[#B8725C] hover:bg-[#F4ECE1] rounded-full"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={handleModalAddToBag}
                            disabled={isMissingRequiredPersonalization}
                            className="flex-1 py-3 px-6 bg-[#B8725C] hover:bg-[#9A533E] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#B8725C] text-white font-semibold text-xs uppercase tracking-widest rounded-full shadow transition-colors"
                          >
                            Add to Bag · {formatCents(modalUnitPriceCents * modalQty)}
                          </button>
                        </div>

                        {Object.entries(selectedProduct.marketplaceLinks || {}).filter(
                          ([, url]) => Boolean(url)
                        ).length > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                            <span className="text-[#2B201D]/60">Prefer a marketplace?</span>
                            <div className="flex flex-wrap gap-2">
                              {Object.entries(selectedProduct.marketplaceLinks || {})
                                .filter(([, url]) => Boolean(url))
                                .map(([key, url]) => (
                                  <a
                                    key={key}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FDFBF9] hover:bg-[#F4ECE1] border border-[#E9DEC4] text-[#2B201D] font-medium transition-colors"
                                  >
                                    <span>{MARKETPLACE_LABELS[key] || key}</span>
                                    <ExternalLink className="w-3 h-3 text-[#B8725C]" />
                                  </a>
                                ))}
                            </div>
                          </div>
                        )}

                        <p className="text-[11px] text-[#3B2A22]/75 bg-[#FDFBF9] border border-[#E9DEC4] rounded-xl px-3 py-2 leading-relaxed">
                          Direct checkout currently ships to the US only — international shoppers can
                          order via{' '}
                          <a
                            href={
                              selectedProduct.marketplaceLinks?.etsy ||
                              'https://triyadesigns.etsy.com'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#9A533E] hover:text-[#B8725C] font-medium underline underline-offset-2 inline-flex items-center gap-0.5"
                          >
                            <span>our Etsy shop</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          .
                        </p>
                      </>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        {Object.entries(selectedProduct.marketplaceLinks || {})
                          .filter(([, url]) => Boolean(url))
                          .map(([key, url]) => (
                            <a
                              key={key}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 py-3 px-6 bg-[#B8725C] hover:bg-[#9A533E] text-white font-semibold text-xs uppercase tracking-widest rounded-full shadow transition-colors inline-flex items-center justify-center gap-2"
                            >
                              <span>Shop on {MARKETPLACE_LABELS[key] || key}</span>
                              <span aria-hidden="true">→</span>
                            </a>
                          ))}
                      </div>
                    )}

                    {selectedProduct.digitalCompanionListing && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <span className="text-[#2B201D]/60">Digital SVG option:</span>
                        <a
                          href={selectedProduct.digitalCompanionListing.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`digital-companion-${selectedProduct.sku}`}
                          className="inline-flex items-center gap-1.5 font-medium text-[#9A533E] hover:text-[#B8725C] underline underline-offset-2"
                        >
                          <span>
                            {selectedProduct.digitalCompanionListing.label ||
                              'Prefer to DIY? Get the digital file on Etsy'}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}

                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => openSupportModal('Product Details')}
                        className="inline-flex items-center gap-1 text-[11px] text-[#2B201D]/55 hover:text-[#B8725C] underline underline-offset-2"
                      >
                        <LifeBuoy className="w-3 h-3" />
                        <span>Having issues?</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- Simulated Stripe Checkout Modal --- */}
        <SimulatedStripeCheckout
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          cart={cart}
          totals={totals}
        />

        {/* --- Support Issue Modal --- */}
        {supportModalState.isOpen && (
          <SupportIssueModal
            isOpen
            onClose={() => setSupportModalState((prev) => ({ ...prev, isOpen: false }))}
            defaultContext={supportModalState.defaultContext}
          />
        )}
      </main>

      <RetailFooter onOpenSupport={() => openSupportModal('Storefront')} />
    </div>
  );
}

export default BrowseHome;
