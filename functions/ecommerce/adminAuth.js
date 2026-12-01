/**
 * Enforce verified Firebase Admin custom claim (`admin: true` + `email_verified: true`)
 * matching `firestore.rules` `isAdmin()` (TDD v2.1 §5.1).
 */
export function assertVerifiedAdmin(authToken) {
  if (!authToken || typeof authToken !== 'object') {
    const err = new Error('Authentication required');
    err.statusCode = 401;
    throw err;
  }
  if (authToken.email_verified !== true || authToken.admin !== true) {
    const err = new Error('Verified admin privileges required');
    err.statusCode = 403;
    throw err;
  }
  return {
    uid: authToken.uid || 'admin',
    email: authToken.email || 'admin@triyadesigns.com',
  };
}
