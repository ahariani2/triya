/**
 * Phase 1 Localhost Prototype Catalog
 * Mirrors the planned Firestore `products` schema using integer cents for all money fields.
 */

export const PROTOTYPE_PRODUCTS = [
  {
    sku: 'TR-CONF-NAME',
    productId: 'custom-name-confetti',
    title: 'Custom Name Confetti | Hand-Lettered Cursive Party Decor',
    subtitle:
      'Brighten up any celebration with personalized hand-lettered cursive word confetti — perfect for birthdays, showers, and table decor.',
    imageUrl:
      'https://i.etsystatic.com/8681361/r/il/07f8bd/3684749400/il_794xN.3684749400_lch0.jpg',
    badge: 'Best Seller',
    tags: ['Confetti', 'Personalized'],
    priceCents: 1450,
    directCheckoutEnabled: true,
    inventoryType: 'made_to_order',
    stockCount: null,
    leadTimeText: 'Ships in 2–4 business days',
    variants: [
      { id: 'pack-50', label: '50 Pieces', priceDeltaCents: 0 },
      { id: 'pack-100', label: '100 Pieces', priceDeltaCents: 650 },
      { id: 'pack-200', label: '200 Pieces', priceDeltaCents: 1550 },
    ],
    allowPersonalization: true,
    personalizationPrompt:
      "Enter the custom name(s) and color preference (e.g. 'Maya' in Gold Glitter)",
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/1049257734',
    },
    l52Sales: 4505,
  },
  {
    sku: 'TR-DECL-TRASH',
    productId: 'minimalist-trash-recycling-icon-decals',
    title: 'Minimalist Trash & Recycling Icon Decals',
    subtitle:
      'Upgrade your home decor with minimalist Trash and Recycling vinyl decals — an effortless DIY upgrade for kitchen bins.',
    imageUrl:
      'https://i.etsystatic.com/8681361/r/il/44d4ff/3797683346/il_fullxfull.3797683346_h1gm.jpg',
    badge: 'Best Seller',
    tags: ['Decals', 'Home Decor'],
    priceCents: 1199,
    directCheckoutEnabled: true,
    inventoryType: 'in_stock',
    stockCount: 28,
    leadTimeText: 'Ships in 1–2 business days',
    variants: [
      { id: 'matte-black', label: 'Matte Black', priceDeltaCents: 0, swatchColor: '#2B201D' },
      { id: 'brushed-silver', label: 'Brushed Silver', priceDeltaCents: 100, swatchColor: '#A8B0B8' },
      { id: 'crisp-white', label: 'Crisp White', priceDeltaCents: 0, swatchColor: '#F5F5F4' },
    ],
    allowPersonalization: false,
    personalizationPrompt: null,
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/1198527768',
      amazon: 'https://www.amazon.com/dp/B0D7FGYX1W',
    },
    l52Sales: 4081,
  },
  {
    sku: 'TR-CONF-AGE',
    productId: 'milestone-age-confetti',
    title: 'Milestone Age Confetti | Personalized Birthday Numbers',
    subtitle:
      'Celebrate milestone birthdays and anniversaries with custom age number confetti cut in your choice of glitter or cardstock colors.',
    imageUrl:
      'https://i.etsystatic.com/8681361/r/il/1572d5/4608287592/il_794xN.4608287592_3irr.jpg',
    badge: 'Trending',
    tags: ['Confetti', 'Personalized'],
    priceCents: 1299,
    directCheckoutEnabled: true,
    inventoryType: 'made_to_order',
    stockCount: null,
    leadTimeText: 'Ships in 2–4 business days',
    variants: [
      { id: 'gold-glitter', label: 'Gold Glitter', priceDeltaCents: 0, swatchColor: '#D4AF37' },
      { id: 'rose-gold', label: 'Rose Gold Glitter', priceDeltaCents: 100, swatchColor: '#C98A82' },
      { id: 'silver-glitter', label: 'Silver Glitter', priceDeltaCents: 0, swatchColor: '#BFC5CC' },
    ],
    allowPersonalization: true,
    personalizationPrompt:
      'Enter the milestone age number (e.g. 30, 40, 50) & optional accent color',
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/1413192625',
      amazon: 'https://www.amazon.com/dp/B0BVY2GY7W',
    },
    l52Sales: 1363,
  },
  {
    sku: 'TR-CONF-RING',
    productId: 'glitter-diamond-ring-confetti',
    title: 'Glitter Diamond Ring Confetti | Bridal & Bachelorette',
    subtitle:
      'Sparkling diamond ring confetti crafted for engagements, bridal showers, and bachelorette table styling.',
    imageUrl:
      'https://i.etsystatic.com/8681361/r/il/828cd5/5893449771/il_794xN.5893449771_4mld.jpg',
    badge: 'Best Seller',
    tags: ['Confetti', 'Bridal'],
    priceCents: 1350,
    directCheckoutEnabled: true,
    inventoryType: 'low_stock',
    stockCount: 3,
    leadTimeText: 'Ships in 1–2 business days',
    variants: [
      {
        id: 'gold',
        label: 'Glitter Gold',
        priceDeltaCents: 0,
        swatchColor: '#D4AF37',
        imageUrl:
          'https://i.etsystatic.com/8681361/r/il/828cd5/5893449771/il_794xN.5893449771_4mld.jpg',
      },
      {
        id: 'silver',
        label: 'Glitter Silver',
        priceDeltaCents: 0,
        swatchColor: '#C0C5CE',
        imageUrl:
          'https://i.etsystatic.com/8681361/r/il/3aa1e1/5924876723/il_fullxfull.5924876723_aepy.jpg',
      },
      {
        id: 'blush-pink',
        label: 'Blush Pink & White',
        priceDeltaCents: 150,
        swatchColor: '#E6B8B8',
        imageUrl:
          'https://i.etsystatic.com/8681361/r/il/828cd5/5893449771/il_794xN.5893449771_4mld.jpg',
      },
    ],
    allowPersonalization: false,
    personalizationPrompt: null,
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/1685276640',
      amazon: 'https://www.amazon.com/dp/B0D214P6HW',
    },
    l52Sales: 1501,
  },
  {
    sku: 'TR-CONF-GRAD',
    productId: 'graduation-confetti-glitter-party-table-decor',
    title: 'Graduation Confetti | Glitter Party Table Decor (Set of 40)',
    subtitle:
      'Celebrate your grad with sparkling glitter graduation confetti. Ready to scatter across party tables, gift boxes, and invitations.',
    imageUrl:
      'https://i.etsystatic.com/8681361/r/il/ef9072/6650644182/il_fullxfull.6650644182_i9e4.jpg',
    badge: 'Best Seller',
    tags: ['Confetti', 'Graduation'],
    priceCents: 1150,
    directCheckoutEnabled: true,
    inventoryType: 'in_stock',
    stockCount: 19,
    leadTimeText: 'Ships in 1–2 business days',
    variants: [],
    allowPersonalization: false,
    personalizationPrompt: null,
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/783061466',
    },
    l52Sales: 451,
  },
  {
    sku: 'TR-RAKH-BRAID',
    productId: 'handcrafted-braided-rakhis',
    title: 'Handcrafted Braided Rakhis | Raksha Bandhan',
    subtitle:
      'Modern yet traditional hand-braided Rakhis featuring rich burgundy, navy, teal, and gold threads.',
    imageUrl:
      'https://i.etsystatic.com/8681361/r/il/24c1d6/2299831287/il_fullxfull.2299831287_5dtj.jpg',
    badge: 'Best Seller',
    tags: ['Rakhis', 'Indian'],
    priceCents: 1600,
    directCheckoutEnabled: true,
    inventoryType: 'in_stock',
    stockCount: 16,
    leadTimeText: 'Ships in 1–2 business days',
    variants: [
      { id: 'burgundy-gold', label: 'Burgundy & Gold', priceDeltaCents: 0, swatchColor: '#7C2D36' },
      { id: 'navy-gold', label: 'Navy & Gold', priceDeltaCents: 0, swatchColor: '#1E3A5F' },
      { id: 'teal-gold', label: 'Teal & Gold', priceDeltaCents: 0, swatchColor: '#1D6B68' },
      { id: 'set-of-3', label: 'Complete Set of 3', priceDeltaCents: 2600 },
    ],
    allowPersonalization: false,
    personalizationPrompt: null,
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/751581424',
    },
    l52Sales: 447,
  },
  {
    sku: 'TR-DIGI-DESI',
    productId: 'diy-desi-wedding-photobooth-props',
    title: 'DIY Desi Wedding Photobooth Props | Printable PDF Set',
    subtitle:
      'Instant digital download cut-files designed for Indian weddings, Sangeet nights, and colorful Mehndi celebrations.',
    imageUrl:
      'https://i.etsystatic.com/26938878/r/il/603fcd/3482731131/il_1140xN.3482731131_4has.jpg',
    badge: 'Digital Download',
    tags: ['Digital', 'Indian'],
    priceCents: 899,
    directCheckoutEnabled: false,
    inventoryType: 'marketplace_only',
    stockCount: null,
    leadTimeText: null,
    variants: [],
    allowPersonalization: false,
    personalizationPrompt: null,
    marketplaceLinks: {
      etsy: 'https://triyadesigns.etsy.com/listing/1105573815',
    },
    l52Sales: 484,
  },
];

/**
 * Format integer cents as a USD currency string (e.g., 2499 -> "$24.99").
 */
export function formatCents(cents) {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  const sign = safeCents < 0 ? '-' : '';
  const absDollars = (Math.abs(safeCents) / 100).toFixed(2);
  return `${sign}$${absDollars}`;
}

/**
 * Find a variant object on a product by ID, falling back to the first variant if omitted.
 */
export function getProductVariant(product, variantId) {
  if (!product || !Array.isArray(product.variants) || product.variants.length === 0) {
    return null;
  }
  if (!variantId) {
    return product.variants[0];
  }
  return product.variants.find((v) => v.id === variantId) || product.variants[0];
}

/**
 * Compute authoritative unit price in integer cents for a product + optional variantId.
 */
export function getProductUnitPriceCents(product, variantId) {
  if (!product) return 0;
  const baseCents = Number.isFinite(product.priceCents) ? product.priceCents : 0;
  const variant = getProductVariant(product, variantId);
  const deltaCents = variant && Number.isFinite(variant.priceDeltaCents) ? variant.priceDeltaCents : 0;
  return baseCents + deltaCents;
}

/**
 * Lookup a catalog item by SKU.
 */
export function getProductBySku(sku) {
  return PROTOTYPE_PRODUCTS.find((item) => item.sku === sku) || null;
}
