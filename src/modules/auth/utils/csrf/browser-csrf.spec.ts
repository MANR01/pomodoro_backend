import { setBrowserCookies } from '@modules/auth/utils/cookies/browser-cookies';
import { browserCsrfMiddleware } from '@modules/auth/utils/csrf/browser-csrf';
import type { Request, Response, NextFunction } from 'express';

const secret = 'correct-secret-longer-than-32-bytes';
const origin = 'http://localhost:8100';
function makeReq(
  path: string,
  options: {
    method?: string;
    cookie?: string;
    csrf?: string;
    origin?: string;
    site?: string;
    authorization?: string;
  } = {},
) {
  const headers: Record<string, string> = {};
  if (options.cookie) headers.cookie = options.cookie;
  if (options.origin) headers.origin = options.origin;
  if (options.site) headers['sec-fetch-site'] = options.site;
  if (options.authorization) headers.authorization = options.authorization;
  return {
    path,
    method: options.method ?? 'POST',
    protocol: 'http',
    headers,
    get: (name: string) =>
      name.toLowerCase() === 'host'
        ? 'localhost:3000'
        : name.toLowerCase() === 'x-csrf-token'
          ? options.csrf
          : undefined,
  } as unknown as Request;
}
function makeRes() {
  const status = jest.fn();
  const response = { status, json: jest.fn() };
  status.mockReturnValue(response);
  return { response: response as unknown as Response, status };
}
function createCookies() {
  const values: string[] = [];
  const res = {
    append: (_k: string, v: string) => {
      values.push(v);
    },
  } as unknown as Response;
  setBrowserCookies(
    res,
    {
      accessToken:
        'header.eyJzaWQiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEifQ.signature',
      refreshToken:
        '11111111-1111-4111-8111-111111111111.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      expiresIn: 900,
      refreshExpiresIn: 3000,
    },
    false,
    secret,
  );
  const csrf = decodeURIComponent(
    values[2].split(';')[0].slice('jp_csrf='.length),
  );
  return {
    cookie: `jp_access=header.eyJzaWQiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEifQ.signature; jp_csrf=${encodeURIComponent(csrf)}`,
    csrf,
  };
}

describe('Protección CSRF', () => {
  const middleware = browserCsrfMiddleware([origin], secret);
  const next = jest.fn() as NextFunction;
  beforeEach(() => jest.clearAllMocks());
  it('rechaza Origin no permitido, incluso login', () => {
    const { response, status } = makeRes();
    middleware(
      makeReq('/api/auth/login', { origin: 'https://evil.example' }),
      response,
      next,
    );
    expect(status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
  it('rechaza peticiones cross-site aunque Origin falte', () => {
    const { response, status } = makeRes();
    middleware(
      makeReq('/api/auth/login', { site: 'cross-site' }),
      response,
      next,
    );
    expect(status).toHaveBeenCalledWith(403);
  });
  it('rechaza mutación sin CSRF válido', () => {
    const { response, status } = makeRes();
    middleware(
      makeReq('/api/skills', { cookie: createCookies().cookie, origin }),
      response,
      next,
    );
    expect(status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
  it('permite mutación con doble submit firmado', () => {
    const { cookie, csrf } = createCookies();
    middleware(
      makeReq('/api/skills', { cookie, csrf, origin }),
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalled();
  });
  it('permite GET sin token y Postman con Bearer', () => {
    middleware(makeReq('/api/skills', { method: 'GET' }), makeRes(), next);
    middleware(
      makeReq('/api/skills', { authorization: 'Bearer token' }),
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalledTimes(2);
  });
});
