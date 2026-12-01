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
