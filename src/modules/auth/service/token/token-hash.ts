import { randomBytes, createHash } from 'node:crypto';

export const ACCESS_SECONDS = 15 * 60;
export const REFRESH_DAYS = 30;
export const REFRESH_PATTERN =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([A-Za-z0-9_-]{64})$/i;

export function refreshHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function newRefreshToken(sessionId: string): string {
  return `${sessionId}.${randomBytes(48).toString('base64url')}`;
}
