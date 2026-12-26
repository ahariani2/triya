import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  CheckCircle2,
  LifeBuoy,
  Sparkles,
  ExternalLink,
  ArrowRight,
  ThumbsUp,
} from 'lucide-react';
import { formatCents } from '../../data/prototypeCatalog';
import {
  getCart,
  calculateCartTotals,
  getRecentDiagnosticErrors,
  registerDiagnosticErrorListeners,
} from '../../utils/prototypeStore';
import {
  isLiveBackendEnabled,
  submitSupportIssue,
} from '../../services/ecommerceApi';
import {
  SUPPORT_FAQ_TOPICS,
  matchSupportFaqTopic,
} from './supportFaqTopics';

const ISSUE_CONTEXTS = [
  'Storefront',
  'Product Details',
  'Shopping Bag',
  'Checkout',
  'Order Lookup',
  'Other',
];

function SupportIssueModal({
  isOpen,
  onClose,
  defaultContext = 'Storefront',
  orderNumber = '',
}) {
  const [contextArea, setContextArea] = useState(
    ISSUE_CONTEXTS.includes(defaultContext) ? defaultContext : 'Storefront'
  );
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [forceContactForm, setForceContactForm] = useState(false);
  const [deflectedResolved, setDeflectedResolved] = useState(false);
  const [orderRef, setOrderRef] = useState(orderNumber || '');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    registerDiagnosticErrorListeners();
  }, []);

  const matchedFaq = useMemo(
    () => matchSupportFaqTopic({ selectedTopicId, queryText: description }),
    [selectedTopicId, description]
  );

  // When a user selects a FAQ topic, show the instant answer first before revealing the contact form
  const showDeflectionOnly = Boolean(selectedTopicId && matchedFaq && !forceContactForm);

  if (!isOpen) return null;

  const handleClose = () => {
    setSubmitted(false);
    setDeflectedResolved(false);
    setSelectedTopicId(null);
    setForceContactForm(false);
    setSubmitError('');
    setIsSubmitting(false);
    setDescription('');
    onClose();
  };

  const handleTopicSelect = (topicId) => {
    if (selectedTopicId === topicId) {
      setSelectedTopicId(null);
      setForceContactForm(false);
      return;
    }
    setSelectedTopicId(topicId);
    setForceContactForm(false);
    setDeflectedResolved(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim() || isSubmitting) return;

    const cartTotals = calculateCartTotals(getCart());
    const trimmedOrder = orderRef.trim();
    const diagnostics = {
      screenContext: contextArea,
      ...(selectedTopicId ? { supportTopic: selectedTopicId } : {}),
      ...(trimmedOrder ? { orderNumber: trimmedOrder } : {}),
      route: window.location.hash || window.location.pathname,
      timestamp: new Date().toISOString(),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      userAgent: navigator.userAgent,
      cartSummary: `${cartTotals.itemCount} item(s), ${formatCents(cartTotals.subtotalCents)}`,
      recentErrors: getRecentDiagnosticErrors(),
    };

    if (!isLiveBackendEnabled()) {
      console.info('[Triya Support Report]', {
        contextArea,
        orderNumber: trimmedOrder || null,
        email: email.trim() || null,
        description: description.trim(),
        diagnostics,
      });
      setSubmitted(true);
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const messageBody = trimmedOrder
        ? `[Order ${trimmedOrder}] ${description.trim()}`
        : description.trim();
      const res = await submitSupportIssue({
        email: email.trim(),
        message: messageBody,
        diagnostics,
      });
      if (res.statusCode >= 200 && res.statusCode < 300) {
        setSubmitted(true);
      } else {
        setSubmitError(res.body?.error || 'Unable to send your note right now. Please try again.');
      }
    } catch {
      setSubmitError('Unable to reach support service. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs overflow-y-auto"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Report an issue"
    >
      <div
        className="bg-white rounded-3xl border border-[#E9DEC4] shadow-2xl max-w-md w-full overflow-hidden relative my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-[#F4ECE1]/60 border-b border-[#E9DEC4] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#B8725C]">
            <LifeBuoy className="w-4 h-4" />
            <h2 className="font-serif text-lg font-normal text-[#B8725C]">
              Having issues?
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-full bg-white hover:bg-[#FDFBF9] text-[#2B201D]/60 hover:text-[#2B201D] border border-[#E9DEC4]"
            aria-label="Close support dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-[#2B201D] leading-relaxed">
              Thanks for letting us know! Your note has been sent to{' '}
              <span className="font-semibold text-[#B8725C]">
                support@triyadesigns.com
              </span>
              .
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="px-6 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#AA6767] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Done
            </button>
          </div>
        ) : deflectedResolved ? (
          <div className="p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2] flex items-center justify-center mx-auto">
              <ThumbsUp className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-[#2B201D] leading-relaxed">
              Glad that helped! Reach back out anytime if you need a hand.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="px-6 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#AA6767] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Back to Shop
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            {/* Quick FAQ Pre-Screening Topics */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-2">
                Quick answers — pick a topic
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUPPORT_FAQ_TOPICS.map((topic) => {
                  const isActive = selectedTopicId === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => handleTopicSelect(topic.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
                        isActive
                          ? 'bg-[#B8725C] text-white border-[#B8725C]'
                          : 'bg-[#FDFBF9] text-[#3B2A22] border-[#E9DEC4] hover:bg-[#F4ECE1]'
                      }`}
                    >
                      {topic.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instant FAQ Answer + Self-Service CTA */}
            {matchedFaq && (
              <div
                data-testid="support-instant-faq"
                className="p-4 rounded-2xl bg-[#F5EFE6]/85 border border-[#D4C3B0] space-y-3"
              >
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-[#9A533E] flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#3B2A22]">
                      {matchedFaq.title}
                    </p>
                    <p className="text-xs text-[#2B201D]/80 leading-relaxed">
                      {matchedFaq.answer}
                    </p>
                  </div>
                </div>

                {matchedFaq.cta && (
                  <div>
                    {matchedFaq.cta.external ? (
                      <a
                        href={matchedFaq.cta.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#FDFBF9] border border-[#D4C3B0] text-xs font-semibold text-[#9A533E] transition-colors"
                      >
                        <span>{matchedFaq.cta.label}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <Link
                        to={matchedFaq.cta.to}
                        onClick={handleClose}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#FDFBF9] border border-[#D4C3B0] text-xs font-semibold text-[#9A533E] transition-colors"
                      >
                        <span>{matchedFaq.cta.label}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-[#D4C3B0]/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#3B2A22]/75 font-medium">Did this help?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDeflectedResolved(true)}
                      className="px-3 py-1.5 rounded-full bg-[#E8F3EC] hover:bg-[#d8ebdf] text-[#1B4332] border border-[#B7D7C2] font-semibold transition-colors"
                    >
                      Yes, all set
                    </button>
                    {!forceContactForm && (
                      <button
                        type="button"
                        onClick={() => setForceContactForm(true)}
                        className="px-3 py-1.5 rounded-full bg-white hover:bg-[#FDFBF9] text-[#9A533E] border border-[#D4C3B0] font-semibold transition-colors"
                      >
                        I still need help → Contact us
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Contact Form (hidden when user picked a FAQ topic until they click "I still need help") */}
            {!showDeflectionOnly && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="support-context"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
                  >
                    Where did you run into an issue?
                  </label>
                  <select
                    id="support-context"
                    value={contextArea}
                    onChange={(e) => setContextArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF9] border border-[#E9DEC4] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                  >
                    {ISSUE_CONTEXTS.map((ctx) => (
                      <option key={ctx} value={ctx}>
                        {ctx}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="support-email"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
                    >
                      Email (optional)
                    </label>
                    <input
                      id="support-email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF9] border border-[#E9DEC4] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="support-order"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
                    >
                      Order # (optional)
                    </label>
                    <input
                      id="support-order"
                      type="text"
                      placeholder="e.g., 2648192045"
                      value={orderRef}
                      onChange={(e) => setOrderRef(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF9] border border-[#E9DEC4] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="support-description"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
                  >
                    Send message to Trisha
                  </label>
                  <textarea
                    id="support-description"
                    rows={3}
                    required
                    placeholder="Tell us briefly what went wrong or what you expected..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF9] border border-[#E9DEC4] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                  />
                </div>

                <p className="text-[11px] text-[#2B201D]/60 leading-relaxed">
                  Basic page &amp; browser details are included automatically to help us fix it faster.
                </p>

                {submitError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                    {submitError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-full border border-[#E9DEC4] hover:bg-[#F4ECE1] text-xs font-medium text-[#2B201D]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#AA6767] disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-wider shadow-xs transition-colors"
                  >
                    {isSubmitting ? 'Sending...' : 'Send Note'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default SupportIssueModal;
