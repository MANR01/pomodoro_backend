import { newRefreshToken, REFRESH_PATTERN, refreshHash } from './token-hash';

describe('refresh token helpers', () => {
  const sessionId = '5e201dfc-634c-462d-9f1c-d1cc55f63393';

  it('hashes tokens as lowercase SHA-256 hex', () => {
    expect(refreshHash('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('generates unique refresh tokens matching the accepted format', () => {
    const first = newRefreshToken(sessionId);
    const second = newRefreshToken(sessionId);

    expect(first).toMatch(REFRESH_PATTERN);
    expect(second).toMatch(REFRESH_PATTERN);
    expect(first.split('.')[0]).toBe(sessionId);
    expect(first.split('.')[1]).toHaveLength(64);
    expect(first).not.toBe(second);
  });

  it.each([
    'not-a-uuid.' + 'a'.repeat(64),
    `${sessionId}.${'a'.repeat(63)}`,
    `${sessionId}.${'!'.repeat(64)}`,
  ])('rejects malformed refresh token %s', (token) => {
    expect(REFRESH_PATTERN.test(token)).toBe(false);
  });
});
