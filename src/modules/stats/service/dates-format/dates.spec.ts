import { BadRequestException } from '@nestjs/common';
import {
  addStatsDays,
  formatStatsDate,
  getMexicoToday,
  parseStatsDate,
} from './dates';

describe('stats date helpers', () => {
  it('parses valid ISO calendar dates', () => {
    expect(parseStatsDate('2026-12-07').toISOString()).toBe(
      '2026-12-07T00:00:00.000Z',
    );
  });

  it('rejects dates outside the YYYY-MM-DD format', () => {
    expect(() => parseStatsDate('07-12-2026')).toThrow(BadRequestException);
  });

  it('rejects invalid calendar dates', () => {
    expect(() => parseStatsDate('2026-02-30')).toThrow(BadRequestException);
  });

  it('formats a date as an ISO calendar date', () => {
    expect(formatStatsDate(new Date('2026-12-07T18:30:00.000Z'))).toBe(
      '2026-12-07',
    );
  });

  it('adds calendar days in UTC', () => {
    expect(
      addStatsDays(new Date('2026-12-07T00:00:00.000Z'), 2).toISOString(),
    ).toBe('2026-12-09T00:00:00.000Z');
  });

  it('uses empty strings when the date formatter omits parts', () => {
    const formatToParts = jest
      .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
      .mockReturnValue([{ type: 'year', value: '2026' }]);

    try {
      expect(getMexicoToday()).toBe('2026--');
    } finally {
      formatToParts.mockRestore();
    }
  });
});
