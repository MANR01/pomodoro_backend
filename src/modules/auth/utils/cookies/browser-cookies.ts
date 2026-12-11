import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

export const ACCESS_COOKIE = 'jp_access';
export const REFRESH_COOKIE = 'jp_refresh';
export const CSRF_COOKIE = 'jp_csrf';

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) {
      try {
        return decodeURIComponent(value.join('='));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function serializeCookie(
  name: string,
  value: string,
  options: { httpOnly: boolean; maxAge: number; path: string; secure: boolean },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path}`,
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(options.maxAge))}`,
  ];
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}

export interface BrowserTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
}

function signature(nonce: string, secret: string, sessionId: string): string {
  return createHmac('sha256', secret)
    .update(`${sessionId}!${nonce}`)
    .digest('hex');
}

/** El sid se usa solo para ligar CSRF a la sesión; el guard verifica después el JWT. */
export function cookieSessionId(request: Request): string | undefined {
  const refresh = readCookie(request, REFRESH_COOKIE);
  if (refresh && /^[0-9a-f-]{36}\.[A-Za-z0-9_-]{64}$/i.test(refresh)) {
    return refresh.split('.')[0];
  }
  const access = readCookie(request, ACCESS_COOKIE);
  if (!access) return undefined;
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(access.split('.')[1] ?? '', 'base64url').toString('utf8'),
    );
    if (
      payload &&
      typeof payload === 'object' &&
      'sid' in payload &&
      typeof payload.sid === 'string'
    ) {
      return payload.sid;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function csrfValid(
  token: string | undefined,
  secret: string,
  sessionId: string | undefined,
): boolean {
  if (!token || !sessionId) return false;
  const [nonce, digest, extra] = token.split('.');
  if (
    extra ||
    !nonce ||
    !digest ||
    !/^[a-f0-9]{32}$/.test(nonce) ||
    !/^[a-f0-9]{64}$/.test(digest)
  ) {
    return false;
  }
  return timingSafeEqual(
    Buffer.from(signature(nonce, secret, sessionId), 'hex'),
    Buffer.from(digest, 'hex'),
  );
}

export function setBrowserCookies(
  response: Response,
  tokens: BrowserTokens,
  secure: boolean,
  csrfSecret: string,
): void {
  const nonce = randomBytes(16).toString('hex');
  const sessionId = tokens.refreshToken.split('.')[0];
  const csrf = `${nonce}.${signature(nonce, csrfSecret, sessionId)}`;
  response.append(
    'Set-Cookie',
    serializeCookie(ACCESS_COOKIE, tokens.accessToken, {
      httpOnly: true,
      maxAge: tokens.expiresIn,
      path: '/api',
      secure,
    }),
  );
  response.append(
    'Set-Cookie',
    serializeCookie(REFRESH_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      maxAge: tokens.refreshExpiresIn,
      path: '/api/auth',
      secure,
    }),
  );
  response.append(
    'Set-Cookie',
    serializeCookie(CSRF_COOKIE, csrf, {
      httpOnly: false,
      maxAge: tokens.refreshExpiresIn,
      path: '/',
      secure,
    }),
  );
}

export function clearBrowserCookies(response: Response, secure: boolean): void {
  response.append(
    'Set-Cookie',
    serializeCookie(ACCESS_COOKIE, '', {
      httpOnly: true,
      maxAge: 0,
      path: '/api',
      secure,
    }),
  );
  response.append(
    'Set-Cookie',
    serializeCookie(REFRESH_COOKIE, '', {
      httpOnly: true,
      maxAge: 0,
      path: '/api/auth',
      secure,
    }),
  );
  response.append(
    'Set-Cookie',
    serializeCookie(CSRF_COOKIE, '', {
      httpOnly: false,
      maxAge: 0,
      path: '/',
      secure,
    }),
  );
}
