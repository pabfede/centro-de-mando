// Simple stateless share token (7-day expiry, base64 encoded - for MVP only)
// In production, replace with proper JWT library like jsonwebtoken or jose

export interface ShareToken {
  habitId: string;
  createdAt: number;
  exp: number;
}

export function generateShareToken(habitId: string): { token: string; expiresAt: Date } {
  const now = Date.now();
  const expiresAt = new Date(now + 7 * 24 * 60 * 60 * 1000); // 7 days

  const payload: ShareToken = {
    habitId,
    createdAt: now,
    exp: Math.floor(expiresAt.getTime() / 1000),
  };

  // MVP: base64 encoding (not cryptographically secure, for dev only)
  // Replace with proper JWT signing in production
  const token = btoa(JSON.stringify(payload));
  return { token, expiresAt };
}

export function validateShareToken(token: string): ShareToken | null {
  try {
    // MVP: decode base64 (replace with proper JWT verification in production)
    const decoded = JSON.parse(atob(token));
    const now = Math.floor(Date.now() / 1000);

    if (decoded.exp && decoded.exp < now) {
      return null; // Expired
    }

    return decoded as ShareToken;
  } catch {
    return null;
  }
}

export function getShareUrl(token: string): string {
  const baseUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://app.com';
  return `${baseUrl}/share/${token}`;
}
