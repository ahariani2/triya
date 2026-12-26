/**
 * Cloud Function to replicate custom quote documents from the customer-facing
 * 'triya-designs' project directly into the private 'triya-admin' database,
 * and dispatch real-time FCM push notifications to registered admin devices.
 */
const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Initialize the local storefront database context
admin.initializeApp();

// Initialize the target administrative database context using service account credentials
const serviceAccount = require('./service-account.json');
const adminApp = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: "triya-admin"
}, 'adminTarget');
const adminDb = adminApp.firestore();
const adminMessaging = admin.messaging(adminApp);

exports.replicateQuoteToAdmin = functions.firestore
  .document('quotes/{quoteId}')
  .onCreate(async (snapshot, context) => {
    const quoteId = context.params.quoteId;
    const quoteData = snapshot.data();

    console.log(`⚡ Event triggered: Replicating Quote ${quoteId} to triya-admin...`);

    try {
      // Map storefront document fields to the Admin B2B schema
      const payload = {
        name: quoteData.name || 'Anonymous Client',
        email: quoteData.email || '',
        companyName: quoteData.companyName || null,
        referralSource: quoteData.referralSource || null,
        timeline: quoteData.timeline || null,
        products: quoteData.products || [],
        confettiDetails: quoteData.confettiDetails || null,
        decalDetails: quoteData.decalDetails || null,
        moreInfo: quoteData.moreInfo || '',
        files: quoteData.files || [],
        createdAt: quoteData.createdAt || admin.firestore.FieldValue.serverTimestamp(),
        status: "pending", // Starting workflow status
        replicatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      // 1. Write directly into the triya-admin Firestore database
      await adminDb.collection('quotes').doc(quoteId).set(payload);
      console.log(`✅ Success: Replicated Quote ${quoteId} cleanly.`);

      // 2. Fetch registered FCM tokens from the triya-admin metadata collection
      try {
        const devicesSnap = await adminDb.collection('metadata').doc('admin_devices').get();
        if (devicesSnap.exists) {
          const deviceData = devicesSnap.data();
          const tokens = (deviceData.tokens || [])
            .map(t => t.token)
            .filter(token => typeof token === 'string' && token.length > 0);

          if (tokens.length > 0) {
            console.log(`📣 Sending push notification to ${tokens.length} registered admin device(s)...`);
            
            // Extract the first uploaded image to display as a rich preview in the notification
            const imageFile = (payload.files || []).find(f => 
              f.type?.match(/(jpg|jpeg|png|gif|svg|webp)/i) || 
              f.name?.match(/\.(jpg|jpeg|png|gif|svg|webp)$/i)
            );
            const imageUrl = imageFile ? imageFile.url : null;
            if (imageUrl) {
              console.log(`📸 Attaching logo preview image: ${imageFile.name}`);
            }

            const message = {
              tokens: tokens,
              notification: {
                title: "New B2B Quote Submission! 🎨",
                body: `${payload.name} has requested a custom quote.`,
                ...(imageUrl ? { image: imageUrl } : {})
              },
              data: {
                url: "/quotes"
              }
            };

            const response = await adminMessaging.sendEachForMulticast(message);
            console.log(`✉️ FCM Dispatch success: ${response.successCount} sent, ${response.failureCount} failed.`);
            
            // Clean up invalid/expired tokens if any failed
            if (response.failureCount > 0) {
              const updatedTokens = deviceData.tokens.filter((t, idx) => {
                const res = response.responses[idx];
                const isError = !res.success;
                if (isError) {
                  console.warn(`🗑️ Token expired or invalid: ${t.token.substring(0, 8)}... Error: ${res.error?.code}`);
                }
                return !isError;
              });
              
              if (updatedTokens.length !== deviceData.tokens.length) {
                await adminDb.collection('metadata').doc('admin_devices').set({ tokens: updatedTokens }, { merge: true });
                console.log(`🧹 Database cleaned: Removed invalid tokens.`);
              }
            }
          } else {
            console.log("ℹ️ No registered admin device tokens found in Firestore.");
          }
        } else {
          console.log("ℹ️ admin_devices metadata document does not exist yet.");
        }
      } catch (messagingError) {
        console.error("⚠️ Failed to dispatch FCM push notifications:", messagingError);
        // Do not throw here, so the core replication database write is preserved
      }

      return null;
    } catch (error) {
      console.error(`❌ Failed replication for Quote ${quoteId}:`, error);
      throw new functions.https.HttpsError('internal', 'Replication pipeline failed', error);
    }
  });

// --- Triya Designs Direct Checkout & E-Commerce (Cloud Functions v2) ---
const { onRequest } = require('firebase-functions/v2/https');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');

const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const CRM_HMAC_PEPPER = defineSecret('CRM_HMAC_PEPPER');

function getStorefrontDb() {
  return admin.firestore();
}

function getStripeClient() {
  const Stripe = require('stripe');
  return new Stripe(STRIPE_SECRET_KEY.value());
}

function getClientIp(req) {
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const parts = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return '0.0.0.0';
}

function getRequestOrigin(req) {
  if (typeof req.headers.origin === 'string' && req.headers.origin.trim()) {
    return req.headers.origin.trim();
  }
  const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
  const forwardedProto = req.headers['x-forwarded-proto'] || 'https';
  if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
    const proto = String(forwardedProto).split(',')[0].trim();
    const host = String(forwardedHost).split(',')[0].trim();
    return `${proto}://${host}`;
  }
  return 'https://triyadesigns.com';
}

async function verifyAdminBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;
  try {
    return await admin.auth().verifyIdToken(idToken, true);
  } catch {
    return null;
  }
}

function createFcmSender() {
  return async (message) => {
    try {
      await admin.messaging().sendEachForMulticast(message);
    } catch (err) {
      console.error('FCM dispatch failed:', err);
    }
  };
}

function sendJsonError(res, err) {
  const status = err?.statusCode || 500;
  if (status >= 500) {
    console.error('Cloud Function error:', err);
    res.status(status).json({
      error: 'An unexpected error occurred. Please try again.',
    });
    return;
  }
  res.status(status).json({
    error: err?.message || 'Request failed',
    ...(err?.details ? { details: err.details } : {}),
  });
}

const ADMIN_CORS_ORIGINS = [
  'https://admin.triyadesigns.com',
  'https://triya-designs.web.app',
  /^https:\/\/triya-designs--[a-z0-9-]+\.web\.app$/,
  ...(process.env.FUNCTIONS_EMULATOR === 'true' ? [/^http:\/\/localhost:\d+$/] : []),
];

exports.getCatalog = onRequest(
  { maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'GET') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const { handleGetCatalog } = await import('./ecommerce/getCatalog.js');
      const result = await handleGetCatalog({
        db: getStorefrontDb(),
      });
      if (result.headers) {
        for (const [k, v] of Object.entries(result.headers)) {
          res.setHeader(k, v);
        }
      }
      res.status(result.statusCode).json(result.body);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.createCheckoutSession = onRequest(
  { secrets: [STRIPE_SECRET_KEY], maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const { handleCreateCheckoutSession } = await import('./ecommerce/createCheckoutSession.js');
      const result = await handleCreateCheckoutSession({
        body: req.body,
        db: getStorefrontDb(),
        stripe: getStripeClient(),
        origin: getRequestOrigin(req),
      });
      res.status(200).json(result);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.stripeWebhook = onRequest(
  {
    secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, CRM_HMAC_PEPPER],
    maxInstances: 10,
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const { handleStripeWebhook } = await import('./ecommerce/stripeWebhook.js');
      const { createResendSender } = await import('./ecommerce/resendClient.js');
      const result = await handleStripeWebhook({
        rawBody: req.rawBody,
        signature: req.headers['stripe-signature'],
        webhookSecret: STRIPE_WEBHOOK_SECRET.value(),
        hmacPepper: CRM_HMAC_PEPPER.value(),
        db: getStorefrontDb(),
        stripe: getStripeClient(),
        sendEmail: createResendSender(RESEND_API_KEY.value()),
      });
      res.status(result.statusCode).json(result.body);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.getOrderSummary = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const { handleGetOrderSummary } = await import('./ecommerce/getOrderSummary.js');
    const result = await handleGetOrderSummary({
      sessionId: req.query.session_id,
      db: getStorefrontDb(),
    });
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    sendJsonError(res, err);
  }
});

exports.lookupOrder = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const { handleLookupOrder } = await import('./ecommerce/lookupOrder.js');
    const result = await handleLookupOrder({
      body: req.body,
      clientIp: getClientIp(req),
      db: getStorefrontDb(),
    });
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    sendJsonError(res, err);
  }
});

exports.submitSupportIssue = onRequest(
  { secrets: [RESEND_API_KEY], maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const { handleSubmitSupportIssue } = await import('./ecommerce/submitSupportIssue.js');
      const { createResendSender } = await import('./ecommerce/resendClient.js');
      const result = await handleSubmitSupportIssue({
        body: req.body,
        clientIp: getClientIp(req),
        db: getStorefrontDb(),
        sendEmail: createResendSender(RESEND_API_KEY.value()),
      });
      res.status(result.statusCode).json(result.body);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.ogMetaRenderer = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== 'GET') {
    res.status(405).send('Method not allowed');
    return;
  }
  try {
    const { renderProductOgHtml } = await import('./ecommerce/ogMetaRenderer.js');
    const { isAllowedCheckoutOrigin } = await import('./ecommerce/createCheckoutSession.js');
    const rawOrigin = getRequestOrigin(req);
    const origin = isAllowedCheckoutOrigin(rawOrigin) ? rawOrigin : 'https://triyadesigns.com';
    const pathSegments = (req.path || '').split('/').filter(Boolean);
    const sku =
      (typeof req.query.sku === 'string' && req.query.sku) ||
      (pathSegments[0] === 'product' ? pathSegments[1] : pathSegments[0]) ||
      '';

    let baseHtml =
      '<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Triya Designs</title></head><body><div id="root"></div></body></html>';
    try {
      const htmlRes = await fetch(`${origin}/index.html`);
      if (htmlRes.ok) {
        baseHtml = await htmlRes.text();
      }
    } catch {
      // Fallback to minimal shell when index.html is unavailable
    }

    const result = await renderProductOgHtml({
      sku,
      db: getStorefrontDb(),
      baseHtml,
      origin,
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(result.statusCode).send(result.html);
  } catch (err) {
    sendJsonError(res, err);
  }
});

exports.onOrderCreated = onDocumentCreated(
  { document: 'orders/{orderId}', secrets: [RESEND_API_KEY] },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;
    const { handleOnOrderCreated } = await import('./ecommerce/onOrderCreated.js');
    const { createResendSender } = await import('./ecommerce/resendClient.js');
    await handleOnOrderCreated({
      order: { orderId: event.params.orderId, ...snapshot.data() },
      db: getStorefrontDb(),
      sendEmail: createResendSender(RESEND_API_KEY.value()),
      sendFcm: createFcmSender(),
    });
  }
);

exports.adminUpdateFulfillment = onRequest(
  { secrets: [RESEND_API_KEY], cors: ADMIN_CORS_ORIGINS, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const authToken = await verifyAdminBearerToken(req);
      const { handleAdminUpdateFulfillment } = await import('./ecommerce/adminUpdateFulfillment.js');
      const { createResendSender } = await import('./ecommerce/resendClient.js');
      const result = await handleAdminUpdateFulfillment({
        authToken,
        body: req.body,
        db: getStorefrontDb(),
        sendEmail: createResendSender(RESEND_API_KEY.value()),
      });
      res.status(result.statusCode).json(result.body);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.adminIssueRefund = onRequest(
  { secrets: [STRIPE_SECRET_KEY], cors: ADMIN_CORS_ORIGINS, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const authToken = await verifyAdminBearerToken(req);
      const { handleAdminIssueRefund } = await import('./ecommerce/adminIssueRefund.js');
      const result = await handleAdminIssueRefund({
        authToken,
        body: req.body,
        db: getStorefrontDb(),
        stripe: getStripeClient(),
      });
      res.status(result.statusCode).json(result.body);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.adminAnonymizeCustomer = onRequest(
  { secrets: [CRM_HMAC_PEPPER], cors: ADMIN_CORS_ORIGINS, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    try {
      const authToken = await verifyAdminBearerToken(req);
      const { handleAdminAnonymizeCustomer } = await import('./ecommerce/adminAnonymizeCustomer.js');
      const result = await handleAdminAnonymizeCustomer({
        authToken,
        body: req.body,
        hmacPepper: CRM_HMAC_PEPPER.value(),
        db: getStorefrontDb(),
      });
      res.status(result.statusCode).json(result.body);
    } catch (err) {
      sendJsonError(res, err);
    }
  }
);

exports.checkOverdueOrders = onSchedule(
  { schedule: 'every day 09:00', secrets: [RESEND_API_KEY] },
  async () => {
    const { handleCheckOverdueOrders } = await import('./ecommerce/checkOverdueOrders.js');
    const { createResendSender } = await import('./ecommerce/resendClient.js');
    await handleCheckOverdueOrders({
      db: getStorefrontDb(),
      sendEmail: createResendSender(RESEND_API_KEY.value()),
    });
  }
);
