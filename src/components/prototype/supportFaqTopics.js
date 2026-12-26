export const SUPPORT_FAQ_TOPICS = [
  {
    id: 'tracking',
    label: 'Order status / tracking',
    keywords: [
      'track',
      'tracking',
      'status',
      'where is my order',
      'package',
      'shipped',
      'delivery',
      'usps',
      'ups',
    ],
    title: 'Track your order in seconds',
    answer:
      'Enter your 10-digit order number (or legacy TR-26-XXXXXX code) and checkout email on our Order Lookup page to see live production progress, carrier tracking, and delivery updates.',
    cta: {
      label: 'Go to Order Lookup',
      to: '/order/lookup',
      external: false,
    },
  },
  {
    id: 'international',
    label: 'International shipping',
    keywords: [
      'international',
      'canada',
      'uk',
      'europe',
      'australia',
      'outside us',
      'overseas',
      'ship to',
    ],
    title: 'Ordering from outside the US?',
    answer:
      'Direct checkout on triyadesigns.com currently ships within the US (all 50 states). International shoppers can order the exact same handcrafted designs through our Etsy shop with global shipping & customs handled automatically.',
    cta: {
      label: 'Visit our Etsy Shop',
      href: 'https://triyadesigns.etsy.com',
      external: true,
    },
  },
  {
    id: 'returns',
    label: 'Returns & final sale',
    keywords: ['return', 'refund', 'exchange', 'final sale', 'cancel', 'damaged', 'broken'],
    title: 'Shipping & Return Policy',
    answer:
      'Custom-cut and personalized items are made specifically for your event and are final sale. Unopened non-custom items can be returned within 30 days of delivery. If anything arrived damaged or incorrect, click "I still need help" below and we will make it right.',
    cta: {
      label: 'Read Shipping & Return Policy',
      to: '/policies/returns',
      external: false,
    },
  },
  {
    id: 'typo',
    label: 'Custom text typo / edit',
    keywords: [
      'typo',
      'misspell',
      'spelled wrong',
      'spelling',
      'change name',
      'wrong name',
      'wrong color',
      'edit order',
    ],
    title: 'Need to fix a typo on a custom order?',
    answer:
      'We start cutting personalized confetti within 12–24 hours of order placement. If your order has not entered production yet, click "I still need help" below with your order number and the corrected text so Trisha can update it before cutting.',
    cta: {
      label: 'Check if order is in production',
      to: '/order/lookup',
      external: false,
    },
  },
  {
    id: 'nonprofit',
    label: 'Nonprofit (501(c)(3)) tax exemption',
    keywords: [
      'nonprofit',
      'non-profit',
      '501(c)(3)',
      '501c3',
      'tax exempt',
      'tax-exempt',
      'exemption',
      '01-339',
    ],
    title: 'Nonprofit (501(c)(3)) Tax Exemption',
    answer:
      'Orders shipped outside Texas (to states where we do not collect sales tax) are not charged sales tax automatically at checkout. Any qualifying 501(c)(3) organization shipping to a Texas address may email a completed Texas Sales & Use Tax Exemption Certification (Form 01-339) to support@triyadesigns.com for a tax-exempt invoice or post-checkout tax refund.',
    cta: {
      label: 'View Tax Exemption FAQ',
      to: '/faq',
      external: false,
    },
  },
];

export function matchSupportFaqTopic({ selectedTopicId, queryText }) {
  if (selectedTopicId) {
    const byId = SUPPORT_FAQ_TOPICS.find((t) => t.id === selectedTopicId);
    if (byId) return byId;
  }
  const normalized = (queryText || '').trim().toLowerCase();
  if (!normalized) return null;
  return (
    SUPPORT_FAQ_TOPICS.find((topic) =>
      topic.keywords.some((kw) => normalized.includes(kw))
    ) || null
  );
}
