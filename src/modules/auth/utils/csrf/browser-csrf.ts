import type { Request, Response, NextFunction } from 'express';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  CSRF_COOKIE,
  readCookie,
  cookieSessionId,
  csrfValid,
} from '@modules/auth/utils/cookies/browser-cookies';

/** Origin + Fetch Metadata + signed double-submit para solicitudes con cookies. */
export function browserCsrfMiddleware(
  allowedOrigins: string[],
  secret: string,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const method = req.method.toUpperCase();
    if (
      !['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ||
      !req.path.startsWith('/api/')
    ) {
      next();
      return;
    }
    const origin = req.headers.origin;
    const selfOrigin = `${req.protocol}://${req.get('host') ?? ''}`;
    if (origin && origin !== selfOrigin && !allowedOrigins.includes(origin)) {
      res
        .status(403)
        .json({ statusCode: 403, message: 'Origen no autorizado' });
      return;
    }
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      res
        .status(403)
        .json({ statusCode: 403, message: 'Origen no autorizado' });
      return;
    }
    const isLoginOrRegister = /^\/api\/auth\/(login|register)\/?$/.test(
      req.path,
    );
    const bearer = /^Bearer [^\s]+$/.test(req.headers.authorization ?? '');
    const usesCookie = Boolean(
      readCookie(req, ACCESS_COOKIE) || readCookie(req, REFRESH_COOKIE),
    );
    if (!isLoginOrRegister && !bearer && usesCookie) {
      const cookieToken = readCookie(req, CSRF_COOKIE);
      const headerToken = req.get('X-CSRF-Token');
      if (
        !csrfValid(cookieToken, secret, cookieSessionId(req)) ||
        !headerToken ||
        headerToken !== cookieToken
      ) {
        res.status(403).json({ statusCode: 403, message: 'CSRF inválido' });
        return;
      }
    }
    next();
  };
}
