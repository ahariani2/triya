import { ListingFormat, MarketplacePlatform } from '../schemas/enums.js';

const SEED_TIMESTAMP = '2026-11-30T00:00:00.000Z';

/**
 * 8 realistic Triya Designs SKUs conforming strictly to TDD v2.1 `ProductDocSchema`.
 * Derived from `src/data/prototypeCatalog.js` and expanded with:
 * - Normalized `media[]` + variant `mediaId` references
 * - Explicit per-variant `priceCents`, `unitQuantity`, `weightGrams`, and `VariantFulfillment`
 * - Hybrid physical + DIGITAL companion listing (`TR-CONF-NAME`, `TR-CONF-GRAD`)
 * - Marketplace-only digital SKU (`TR-DIGI-DESI`)
 * - `IN_STOCK` with low-stock threshold (`TR-CONF-RING`) vs. `MADE_TO_ORDER` (`TR-CONF-NAME`, `TR-CONF-AGE`)
 */
export const SEED_CATALOG_PRODUCTS = [
  {
    sku: 'TR-CONF-NAME',
    title: 'Custom Name Confetti | Hand-Lettered Cursive Party Decor',
    subtitle:
      'Brighten up any celebration with personalized hand-lettered cursive word confetti — perfect for birthdays, showers, and table decor.',
    active: true,
    badge: 'Best Seller',
    tags: ['Confetti', 'Personalized'],
    media: [
      {
        id: 'm-conf-name-gold',
        url: 'https://i.etsystatic.com/8681361/r/il/07f8bd/3684749400/il_794xN.3684749400_lch0.jpg',
        alt: 'Gold glitter custom hand-lettered cursive name confetti',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: ['Pack Size'],
      variants: [
        {
          id: 'pack-50',
          label: '50 Pieces',
          optionValues: { 'Pack Size': '50 Pieces' },
          unitQuantity: { count: 50, unit: 'pieces' },
          priceCents: 1450,
          weightGrams: 28,
          mediaId: 'm-conf-name-gold',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2–4 business days',
          },
        },
        {
          id: 'pack-100',
          label: '100 Pieces',
          optionValues: { 'Pack Size': '100 Pieces' },
          unitQuantity: { count: 100, unit: 'pieces' },
          priceCents: 2100,
          weightGrams: 48,
          mediaId: 'm-conf-name-gold',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2–4 business days',
          },
        },
        {
          id: 'pack-200',
          label: '200 Pieces',
          optionValues: { 'Pack Size': '200 Pieces' },
          unitQuantity: { count: 200, unit: 'pieces' },
          priceCents: 3000,
          weightGrams: 85,
          mediaId: 'm-conf-name-gold',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2–4 business days',
          },
        },
      ],
      personalization: {
        prompt: "Enter the custom name(s) and color preference (e.g. 'Maya' in Gold Glitter)",
        maxLengthChars: 140,
        required: false,
      },
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1049257734',
        url: 'https://triyadesigns.etsy.com/listing/1049257734',
        format: ListingFormat.PHYSICAL,
      },
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1049257734-svg',
        url: 'https://triyadesigns.etsy.com/listing/1049257734',
        format: ListingFormat.DIGITAL,
        label: 'Prefer to DIY? Get the digital cut-file on Etsy',
      },
    ],
    specifications: {
      dimensions: 'Approx. 1.5–2.2 in tall',
      materialsOrIngredients: '250gsm no-shed glitter & matte cardstock',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: true,
      safetyWarnings: 'Small paper pieces — keep away from children under 3 years.',
    },
    merchandising: {
      sortScore: 4505,
      featuredRank: 1,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-DECL-TRASH',
    title: 'Minimalist Trash & Recycling Icon Decals',
    subtitle:
      'Upgrade your home decor with minimalist Trash and Recycling vinyl decals — an effortless DIY upgrade for kitchen bins.',
    active: true,
    badge: 'Best Seller',
    tags: ['Decals', 'Home Decor'],
    media: [
      {
        id: 'm-decl-trash-main',
        url: 'https://i.etsystatic.com/8681361/r/il/44d4ff/3797683346/il_fullxfull.3797683346_h1gm.jpg',
        alt: 'Minimalist trash and recycling vinyl icon decals on kitchen bins',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: ['Finish'],
      variants: [
        {
          id: 'matte-black',
          label: 'Matte Black',
          optionValues: { Finish: 'Matte Black' },
          unitQuantity: { count: 2, unit: 'decals' },
          priceCents: 1199,
          weightGrams: 22,
          mediaId: 'm-decl-trash-main',
          swatchColor: '#2B201D',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 28,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'brushed-silver',
          label: 'Brushed Silver',
          optionValues: { Finish: 'Brushed Silver' },
          unitQuantity: { count: 2, unit: 'decals' },
          priceCents: 1299,
          weightGrams: 22,
          mediaId: 'm-decl-trash-main',
          swatchColor: '#A8B0B8',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 19,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'crisp-white',
          label: 'Crisp White',
          optionValues: { Finish: 'Crisp White' },
          unitQuantity: { count: 2, unit: 'decals' },
          priceCents: 1199,
          weightGrams: 22,
          mediaId: 'm-decl-trash-main',
          swatchColor: '#F5F5F4',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 24,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
      ],
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1198527768',
        url: 'https://triyadesigns.etsy.com/listing/1198527768',
        format: ListingFormat.PHYSICAL,
      },
      {
        platform: MarketplacePlatform.AMAZON,
        listingId: 'B0D7FGYX1W',
        url: 'https://www.amazon.com/dp/B0D7FGYX1W',
        format: ListingFormat.PHYSICAL,
      },
    ],
    specifications: {
      dimensions: '4 in x 4 in per icon',
      materialsOrIngredients: 'Waterproof Oracal 651 permanent outdoor vinyl',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: false,
    },
    merchandising: {
      sortScore: 4081,
      featuredRank: 2,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-CONF-AGE',
    title: 'Milestone Age Confetti | Personalized Birthday Numbers',
    subtitle:
      'Celebrate milestone birthdays and anniversaries with custom age number confetti cut in your choice of glitter or cardstock colors.',
    active: true,
    badge: 'Trending',
    tags: ['Confetti', 'Personalized'],
    media: [
      {
        id: 'm-conf-age-gold',
        url: 'https://i.etsystatic.com/8681361/r/il/1572d5/4608287592/il_794xN.4608287592_3irr.jpg',
        alt: 'Milestone birthday number glitter confetti',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: ['Color'],
      variants: [
        {
          id: 'gold-glitter',
          label: 'Gold Glitter',
          optionValues: { Color: 'Gold Glitter' },
          unitQuantity: { count: 75, unit: 'pieces' },
          priceCents: 1299,
          weightGrams: 35,
          mediaId: 'm-conf-age-gold',
          swatchColor: '#D4AF37',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2–4 business days',
          },
        },
        {
          id: 'rose-gold',
          label: 'Rose Gold Glitter',
          optionValues: { Color: 'Rose Gold Glitter' },
          unitQuantity: { count: 75, unit: 'pieces' },
          priceCents: 1399,
          weightGrams: 35,
          mediaId: 'm-conf-age-gold',
          swatchColor: '#C98A82',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2–4 business days',
          },
        },
        {
          id: 'silver-glitter',
          label: 'Silver Glitter',
          optionValues: { Color: 'Silver Glitter' },
          unitQuantity: { count: 75, unit: 'pieces' },
          priceCents: 1299,
          weightGrams: 35,
          mediaId: 'm-conf-age-gold',
          swatchColor: '#BFC5CC',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2–4 business days',
          },
        },
      ],
      personalization: {
        prompt: 'Enter the milestone age number (e.g. 30, 40, 50) & optional accent color',
        maxLengthChars: 140,
        required: false,
      },
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1413192625',
        url: 'https://triyadesigns.etsy.com/listing/1413192625',
        format: ListingFormat.PHYSICAL,
      },
      {
        platform: MarketplacePlatform.AMAZON,
        listingId: 'B0BVY2GY7W',
        url: 'https://www.amazon.com/dp/B0BVY2GY7W',
        format: ListingFormat.PHYSICAL,
      },
    ],
    specifications: {
      dimensions: '1.5 in tall',
      materialsOrIngredients: '250gsm glitter cardstock',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: true,
    },
    merchandising: {
      sortScore: 1363,
      featuredRank: 3,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-CONF-RING',
    title: 'Glitter Diamond Ring Confetti | Bridal & Bachelorette',
    subtitle:
      'Sparkling diamond ring confetti crafted for engagements, bridal showers, and bachelorette table styling.',
    active: true,
    badge: 'Best Seller',
    tags: ['Confetti', 'Bridal'],
    media: [
      {
        id: 'm-ring-gold',
        url: 'https://i.etsystatic.com/8681361/r/il/828cd5/5893449771/il_794xN.5893449771_4mld.jpg',
        alt: 'Glitter gold diamond ring confetti for bridal showers',
        isPrimary: true,
      },
      {
        id: 'm-ring-silver',
        url: 'https://i.etsystatic.com/8681361/r/il/3aa1e1/5924876723/il_fullxfull.5924876723_aepy.jpg',
        alt: 'Glitter silver diamond ring confetti for bridal showers',
      },
    ],
    directCheckout: {
      optionNames: ['Color'],
      variants: [
        {
          id: 'gold',
          label: 'Glitter Gold',
          optionValues: { Color: 'Glitter Gold' },
          unitQuantity: { count: 60, unit: 'pieces' },
          priceCents: 1350,
          weightGrams: 30,
          mediaId: 'm-ring-gold',
          swatchColor: '#D4AF37',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 3,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'silver',
          label: 'Glitter Silver',
          optionValues: { Color: 'Glitter Silver' },
          unitQuantity: { count: 60, unit: 'pieces' },
          priceCents: 1350,
          weightGrams: 30,
          mediaId: 'm-ring-silver',
          swatchColor: '#C0C5CE',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 11,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'blush-pink',
          label: 'Blush Pink & White',
          optionValues: { Color: 'Blush Pink & White' },
          unitQuantity: { count: 60, unit: 'pieces' },
          priceCents: 1500,
          weightGrams: 30,
          mediaId: 'm-ring-gold',
          swatchColor: '#E6B8B8',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 4,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
      ],
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1685276640',
        url: 'https://triyadesigns.etsy.com/listing/1685276640',
        format: ListingFormat.PHYSICAL,
      },
      {
        platform: MarketplacePlatform.AMAZON,
        listingId: 'B0D214P6HW',
        url: 'https://www.amazon.com/dp/B0D214P6HW',
        format: ListingFormat.PHYSICAL,
      },
    ],
    specifications: {
      dimensions: '1.25 in tall',
      materialsOrIngredients: 'Heavyweight glitter cardstock',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: false,
    },
    merchandising: {
      sortScore: 1501,
      featuredRank: 4,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-CONF-GRAD',
    title: 'Graduation Confetti | Glitter Party Table Decor (Set of 40)',
    subtitle:
      'Celebrate your grad with sparkling glitter graduation confetti. Ready to scatter across party tables, gift boxes, and invitations.',
    active: true,
    badge: 'Best Seller',
    tags: ['Confetti', 'Graduation'],
    media: [
      {
        id: 'm-conf-grad-main',
        url: 'https://i.etsystatic.com/8681361/r/il/ef9072/6650644182/il_fullxfull.6650644182_i9e4.jpg',
        alt: 'Glitter graduation cap and diploma confetti set of 40',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: [],
      variants: [
        {
          id: 'default',
          label: 'Set of 40',
          optionValues: {},
          unitQuantity: { count: 40, unit: 'pieces' },
          priceCents: 1150,
          weightGrams: 24,
          mediaId: 'm-conf-grad-main',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 19,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
      ],
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '783061466',
        url: 'https://triyadesigns.etsy.com/listing/783061466',
        format: ListingFormat.PHYSICAL,
      },
    ],
    specifications: {
      dimensions: '1.25 in cap confetti',
      materialsOrIngredients: '250gsm black & gold glitter cardstock',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: false,
    },
    merchandising: {
      sortScore: 451,
      featuredRank: 5,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-RAKH-BRAID',
    title: 'Handcrafted Braided Rakhis | Raksha Bandhan',
    subtitle:
      'Modern yet traditional hand-braided Rakhis featuring rich burgundy, navy, teal, and gold threads.',
    active: true,
    badge: 'Best Seller',
    tags: ['Rakhis', 'Indian'],
    media: [
      {
        id: 'm-rakh-braid-main',
        url: 'https://i.etsystatic.com/8681361/r/il/24c1d6/2299831287/il_fullxfull.2299831287_5dtj.jpg',
        alt: 'Handcrafted braided Rakhis in burgundy, navy, teal, and gold',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: ['Style'],
      variants: [
        {
          id: 'burgundy-gold',
          label: 'Burgundy & Gold',
          optionValues: { Style: 'Burgundy & Gold' },
          unitQuantity: { count: 1, unit: 'rakhi' },
          priceCents: 1600,
          weightGrams: 18,
          mediaId: 'm-rakh-braid-main',
          swatchColor: '#7C2D36',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 16,
            lowStockThreshold: 4,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'navy-gold',
          label: 'Navy & Gold',
          optionValues: { Style: 'Navy & Gold' },
          unitQuantity: { count: 1, unit: 'rakhi' },
          priceCents: 1600,
          weightGrams: 18,
          mediaId: 'm-rakh-braid-main',
          swatchColor: '#1E3A5F',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 12,
            lowStockThreshold: 4,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'teal-gold',
          label: 'Teal & Gold',
          optionValues: { Style: 'Teal & Gold' },
          unitQuantity: { count: 1, unit: 'rakhi' },
          priceCents: 1600,
          weightGrams: 18,
          mediaId: 'm-rakh-braid-main',
          swatchColor: '#1D6B68',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 9,
            lowStockThreshold: 4,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'set-of-3',
          label: 'Complete Set of 3',
          optionValues: { Style: 'Complete Set of 3' },
          unitQuantity: { count: 3, unit: 'rakhis' },
          priceCents: 4200,
          weightGrams: 48,
          mediaId: 'm-rakh-braid-main',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 6,
            lowStockThreshold: 3,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
      ],
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '751581424',
        url: 'https://triyadesigns.etsy.com/listing/751581424',
        format: ListingFormat.PHYSICAL,
      },
    ],
    specifications: {
      dimensions: '12 in braided cotton & metallic zari cord',
      materialsOrIngredients: 'Hand-braided cotton cord and gold metallic thread',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: false,
    },
    merchandising: {
      sortScore: 447,
      featuredRank: 6,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-DIGI-DESI',
    title: 'DIY Desi Wedding Photobooth Props | Printable PDF Set',
    subtitle:
      'Instant digital download cut-files designed for Indian weddings, Sangeet nights, and colorful Mehndi celebrations.',
    active: true,
    badge: 'New',
    tags: ['Digital', 'Indian'],
    media: [
      {
        id: 'm-digi-desi-main',
        url: 'https://i.etsystatic.com/26938878/r/il/603fcd/3482731131/il_1140xN.3482731131_4has.jpg',
        alt: 'Printable Desi wedding photobooth props PDF bundle',
        isPrimary: true,
      },
    ],
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1105573815',
        url: 'https://triyadesigns.etsy.com/listing/1105573815',
        format: ListingFormat.DIGITAL,
        label: 'Instant Digital Download on Etsy',
      },
    ],
    compliance: {
      stripeTaxCode: 'txcd_10501000',
      isFinalSale: true,
    },
    merchandising: {
      sortScore: 484,
      featuredRank: 7,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    sku: 'TR-CONF-DIWALI',
    title: 'Diwali Diya & Lotus Confetti | Festive Table Scatter',
    subtitle:
      'Rich gold, marigold, and magenta diya & lotus cutouts for Diwali dinners, pooja trays, and mithai gift boxes.',
    active: true,
    badge: 'Trending',
    tags: ['Confetti', 'Indian'],
    media: [
      {
        id: 'm-diwali-gold',
        url: 'https://i.etsystatic.com/8681361/r/il/07f8bd/3684749400/il_794xN.3684749400_lch0.jpg',
        alt: 'Gold and marigold Diwali diya and lotus table confetti',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: ['Pack Size'],
      variants: [
        {
          id: 'pack-60',
          label: '60 Pieces',
          optionValues: { 'Pack Size': '60 Pieces' },
          unitQuantity: { count: 60, unit: 'pieces' },
          priceCents: 1399,
          weightGrams: 30,
          mediaId: 'm-diwali-gold',
          swatchColor: '#D4AF37',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 14,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
        {
          id: 'pack-120',
          label: '120 Pieces',
          optionValues: { 'Pack Size': '120 Pieces' },
          unitQuantity: { count: 120, unit: 'pieces' },
          priceCents: 2299,
          weightGrams: 55,
          mediaId: 'm-diwali-gold',
          swatchColor: '#E07A5F',
          active: true,
          fulfillment: {
            mode: 'IN_STOCK',
            stockCount: 8,
            lowStockThreshold: 5,
            leadTimeText: 'Ships in 1–2 business days',
          },
        },
      ],
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1685276699',
        url: 'https://triyadesigns.etsy.com/listing/1685276699',
        format: ListingFormat.PHYSICAL,
      },
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1685276699-svg',
        url: 'https://triyadesigns.etsy.com/listing/1685276699',
        format: ListingFormat.DIGITAL,
        label: 'Prefer to DIY? Get the digital file on Etsy',
      },
    ],
    specifications: {
      dimensions: '1.25–1.5 in festive silhouettes',
      materialsOrIngredients: '250gsm glitter & metallic cardstock',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: false,
    },
    merchandising: {
      sortScore: 920,
      featuredRank: 8,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];
