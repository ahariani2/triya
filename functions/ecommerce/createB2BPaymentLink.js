import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Currency } from '../shared/schemas/enums.js';
import { assertVerifiedAdmin } from './adminAuth.js';

export const B2B_SHIPPING_TAX_CODE = 'txcd_92010001';
export const B2B_GENERAL_TAX_CODE = 'txcd_99999999';
export const DEFAULT_B2B_SUCCESS_URL = 'https://triyadesigns.com/order/success?source=b2b';

export const B2BPaymentSchedule = Object.freeze({
  FULL: 'FULL',
  DEPOSIT_50: 'DEPOSIT_50',
});

export const B2BLineItemSchema = z
  .object({
    description: z.string().trim().min(1).max(200),
    quantity: z.number().int().min(1).max(10000),
    unitAmountCents: z.number().int().positive().max(100_000_000),
  })
  .strict();

export const CreateB2BPaymentLinkRequestSchema = z
  .object({
    quoteId: z.string().trim().min(1).max(128),
    customerName: z.string().trim().min(1).max(160),
    customerEmail: z.string().trim().email().max(254),
    companyName: z.string().trim().max(160).optional(),
    lineItems: z.array(B2BLineItemSchema).min(1).max(50),
    shippingCents: z.number().int().min(0).max(10_000_000).default(0),
    paymentSchedule: z
      .enum([B2BPaymentSchedule.FULL, B2BPaymentSchedule.DEPOSIT_50])
      .default(B2BPaymentSchedule.FULL),
    allowAchBankTransfer: z.boolean().default(true),
    taxExempt: z.boolean().default(false),
    taxExemptCertificateId: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

function makeHttpError(statusCode, message, details = undefined) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details) err.details = details;
  return err;
}

/**
 * Pure helper estimating Stripe Card (2.9% + $0.30) vs. ACH Direct Debit (0.8%, $5.00 cap) fees
 * in integer USD cents.
 */
export function estimateB2BFeesCents(amountCents) {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new RangeError('amountCents must be a non-negative integer');
  }
  if (amountCents === 0) {
    return { cardFeeCents: 0, achFeeCents: 0, achSavingsCents: 0 };
  }
  const cardFeeCents = Math.round(amountCents * 0.029) + 30;
  const achFeeCents = Math.min(500, Math.round(amountCents * 0.008));
  const achSavingsCents = Math.max(0, cardFeeCents - achFeeCents);
  return { cardFeeCents, achFeeCents, achSavingsCents };
}

/**
 * Compute B2B quote financials in integer USD cents, supporting 100% upfront or 50% deposit.
 */
export function calculateB2BQuoteTotals({
  lineItems,
  shippingCents = 0,
  paymentSchedule = B2BPaymentSchedule.FULL,
}) {
  const subtotalCents = lineItems.reduce(
    (sum, item) => sum + item.quantity * item.unitAmountCents,
    0
  );
  const fullTotalCents = subtotalCents + shippingCents;
  const amountDueCents =
    paymentSchedule === B2BPaymentSchedule.DEPOSIT_50
      ? Math.ceil(fullTotalCents / 2)
      : fullTotalCents;
  const balanceRemainingCents = fullTotalCents - amountDueCents;

  return {
    subtotalCents,
    shippingCents,
    fullTotalCents,
    amountDueCents,
    balanceRemainingCents,
  };
}

/**
 * Pure, dependency-injected `createB2BPaymentLink` handler.
 * Enforces verified admin auth, validates custom B2B line items via Zod, creates a Stripe Payment
 * Link (Card or Card + ACH, optional 50% deposit, optional B2B tax exemption), and persists an
 * audit record in `b2b_payment_links/{id}` without modifying live `quotes/` or `mail/` flows.
 */
export async function handleCreateB2BPaymentLink({
  authToken,
  body,
  db,
  stripe,
  nowMs = Date.now(),
}) {
  const admin = assertVerifiedAdmin(authToken);

  const parsed = CreateB2BPaymentLinkRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw makeHttpError(400, 'Invalid B2B payment link payload', parsed.error.issues);
  }

  const req = parsed.data;
  const totals = calculateB2BQuoteTotals({
    lineItems: req.lineItems,
    shippingCents: req.shippingCents,
    paymentSchedule: req.paymentSchedule,
  });

  if (totals.amountDueCents <= 0) {
    throw makeHttpError(400, 'Total amount due must be positive');
  }

  const feeEstimate = estimateB2BFeesCents(totals.amountDueCents);
  const paymentMethodTypes = req.allowAchBankTransfer ? ['card', 'us_bank_account'] : ['card'];
  const taxBehavior = req.taxExempt ? 'inclusive' : 'exclusive';

  let stripeLineItems;
  if (req.paymentSchedule === B2BPaymentSchedule.DEPOSIT_50) {
    const labelParty = req.companyName || req.customerName;
    stripeLineItems = [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: totals.amountDueCents,
          tax_behavior: taxBehavior,
          product_data: {
            name: `50% Deposit — B2B Quote ${req.quoteId} (${labelParty})`,
            ...(req.taxExempt ? {} : { tax_code: B2B_GENERAL_TAX_CODE }),
            metadata: {
              quoteId: req.quoteId,
              paymentSchedule: req.paymentSchedule,
            },
          },
        },
      },
    ];
  } else {
    stripeLineItems = req.lineItems.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: item.unitAmountCents,
        tax_behavior: taxBehavior,
        product_data: {
          name: item.description,
          ...(req.taxExempt ? {} : { tax_code: B2B_GENERAL_TAX_CODE }),
          metadata: {
            quoteId: req.quoteId,
          },
        },
      },
    }));

    if (req.shippingCents > 0) {
      stripeLineItems.push({
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: req.shippingCents,
          tax_behavior: taxBehavior,
          product_data: {
            name: 'B2B Custom Shipping & Handling',
            ...(req.taxExempt ? {} : { tax_code: B2B_SHIPPING_TAX_CODE }),
            metadata: {
              quoteId: req.quoteId,
              kind: 'shipping',
            },
          },
        },
      });
    }
  }

  const recordId = `b2bpl_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const nowDate = new Date(nowMs);

  const stripePayload = {
    line_items: stripeLineItems,
    payment_method_types: paymentMethodTypes,
    automatic_tax: { enabled: !req.taxExempt },
    shipping_address_collection: { allowed_countries: ['US'] },
    after_completion: {
      type: 'redirect',
      redirect: {
        url: `${DEFAULT_B2B_SUCCESS_URL}&quote_id=${encodeURIComponent(req.quoteId)}`,
      },
    },
    metadata: {
      source: 'b2b_quote',
      recordId,
      quoteId: req.quoteId,
      customerEmail: req.customerEmail.toLowerCase(),
      companyName: req.companyName || '',
      paymentSchedule: req.paymentSchedule,
      fullTotalCents: String(totals.fullTotalCents),
      amountDueCents: String(totals.amountDueCents),
      balanceRemainingCents: String(totals.balanceRemainingCents),
      taxExempt: String(req.taxExempt),
      ...(req.taxExemptCertificateId
        ? { taxExemptCertificateId: req.taxExemptCertificateId }
        : {}),
    },
  };

  const stripeLink = await stripe.paymentLinks.create(stripePayload);

  const recordDoc = {
    id: recordId,
    quoteId: req.quoteId,
    stripePaymentLinkId: stripeLink.id,
    url: stripeLink.url,
    status: 'ACTIVE',
    currency: Currency.USD,
    customerName: req.customerName,
    customerEmail: req.customerEmail,
    customerEmailNormalized: req.customerEmail.toLowerCase(),
    ...(req.companyName ? { companyName: req.companyName } : {}),
    lineItems: req.lineItems.map((item) => ({
      ...item,
      lineTotalCents: item.quantity * item.unitAmountCents,
    })),
    subtotalCents: totals.subtotalCents,
    shippingCents: totals.shippingCents,
    fullTotalCents: totals.fullTotalCents,
    amountDueCents: totals.amountDueCents,
    balanceRemainingCents: totals.balanceRemainingCents,
    paymentSchedule: req.paymentSchedule,
    paymentMethodTypes,
    taxExempt: req.taxExempt,
    ...(req.taxExemptCertificateId
      ? { taxExemptCertificateId: req.taxExemptCertificateId }
      : {}),
    ...(req.notes ? { notes: req.notes } : {}),
    feeEstimate,
    createdBy: admin.email,
    createdAt: nowDate,
    updatedAt: nowDate,
  };

  await db.collection('b2b_payment_links').doc(recordId).set(recordDoc);

  return {
    statusCode: 200,
    body: {
      ok: true,
      id: recordId,
      quoteId: req.quoteId,
      stripePaymentLinkId: stripeLink.id,
      url: stripeLink.url,
      paymentSchedule: req.paymentSchedule,
      paymentMethodTypes,
      taxExempt: req.taxExempt,
      ...totals,
      feeEstimate,
    },
  };
}
