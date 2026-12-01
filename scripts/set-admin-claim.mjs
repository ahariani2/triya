#!/usr/bin/env node
/**
 * Grants the Firebase Custom Claim `{ admin: true }` to a specified user email or UID.
 *
 * SAFETY: Defaults to the local Firebase Auth Emulator (`FIREBASE_AUTH_EMULATOR_HOST`).
 * Will refuse to target production unless `--allow-prod` is explicitly passed.
 *
 * Usage (Emulator):
 *   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node scripts/set-admin-claim.mjs --email trisha@triyadesigns.com
 */
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const args = process.argv.slice(2);
const getArg = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const email = getArg('--email');
const uid = getArg('--uid');
const allowProd = args.includes('--allow-prod');
const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (!email && !uid) {
  console.error('Usage: node scripts/set-admin-claim.mjs --email <email> | --uid <uid>');
  process.exit(1);
}

if (!emulatorHost && !allowProd) {
  console.error(
    '[set-admin-claim] Refusing to target production without FIREBASE_AUTH_EMULATOR_HOST. ' +
      'Pass --allow-prod with GOOGLE_APPLICATION_CREDENTIALS only for intentional admin provisioning.'
  );
  process.exit(1);
}

const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'demo-triya-designs';

if (getApps().length === 0) {
  initializeApp({ projectId });
}

const auth = getAuth();

async function run() {
  let user;
  if (uid) {
    user = await auth.getUser(uid);
  } else {
    try {
      user = await auth.getUserByEmail(email);
    } catch (err) {
      if (emulatorHost && err?.code === 'auth/user-not-found') {
        user = await auth.createUser({
          email,
          emailVerified: true,
          displayName: 'Triya Admin (Emulator)',
        });
        console.log(`[set-admin-claim] Created emulator admin user ${user.uid} (${email})`);
      } else {
        throw err;
      }
    }
  }

  const existingClaims = user.customClaims || {};
  await auth.setCustomUserClaims(user.uid, { ...existingClaims, admin: true });

  if (emulatorHost && !user.emailVerified) {
    await auth.updateUser(user.uid, { emailVerified: true });
  }

  console.log(
    `[set-admin-claim] Granted { admin: true } to uid=${user.uid} (${user.email || 'no-email'})` +
      (emulatorHost ? ` on emulator ${emulatorHost}` : ' on production project')
  );
}

run().catch((err) => {
  console.error('[set-admin-claim] Failed:', err);
  process.exit(1);
});
