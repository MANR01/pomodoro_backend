import {
  csrfValid,
  setBrowserCookies,
  clearBrowserCookies,
  readCookie,
} from './browser-cookies';
import type { Request, Response } from 'express';

describe('Cookies de sesión de navegador', () => {
  const secret = 'secret-of-at-least-thirty-two-characters';
  it('emite cookies HttpOnly y CSRF firmado; las revoca por path', () => {
    const values: string[] = [];
    const response = {
      append: jest.fn((_name: string, value: string) => values.push(value)),
    } as unknown as Response;
    setBrowserCookies(
      response,
      {
        accessToken:
          'header.eyJzaWQiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEifQ.signature',
        refreshToken:
          '11111111-1111-4111-8111-111111111111.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        expiresIn: 900,
        refreshExpiresIn: 2592000,
      },
      false,
      secret,
    );
    expect(values).toHaveLength(3);
    expect(values[0]).toContain('HttpOnly');
    expect(values[1]).toContain('Path=/api/auth');
    expect(values[2]).not.toContain('HttpOnly');
    const csrf = decodeURIComponent(
      values[2].split(';')[0].split('=').slice(1).join('='),
    );
    expect(
      csrfValid(csrf, secret, '11111111-1111-4111-8111-111111111111'),
    ).toBe(true);
    expect(
      csrfValid(csrf, secret + 'wrong', '11111111-1111-4111-8111-111111111111'),
    ).toBe(false);
    clearBrowserCookies(response, true);
    expect(values.slice(3)).toHaveLength(3);
    expect(values[3]).toContain('Max-Age=0');
    expect(values[3]).toContain('Secure');
  });
  it('lee cookies URL encoded sin confundir nombres', () => {
    const req = {
      headers: { cookie: 'jp_refresh=abc%3D123; jp_access=xyz' },
    } as Request;
    expect(readCookie(req, 'jp_refresh')).toBe('abc=123');
    expect(readCookie(req, 'missing')).toBeUndefined();
    expect(
      csrfValid('bad', secret, '11111111-1111-4111-8111-111111111111'),
    ).toBe(false);
  });
});
