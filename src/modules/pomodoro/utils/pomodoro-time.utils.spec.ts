import {
  calculateBreakMinutes,
  elapsedSeconds,
  MAX_PAUSE_SECONDS,
} from './pomodoro-time.utils';

describe('pomodoro-time.utils', () => {
  it('establece una pausa máxima de diez minutos', () =>
    expect(MAX_PAUSE_SECONDS).toBe(600));
  it.each([
    [0, 5],
    [1, 5],
    [30, 5],
    [31, 10],
    [60, 10],
    [61, 15],
    [90, 15],
    [91, 20],
    [120, 20],
  ])('recomienda descanso para %i minutos', (focused, expected) => {
    expect(calculateBreakMinutes(focused)).toBe(expected);
  });
  it('calcula segundos completos, truncando milisegundos', () => {
    const start = new Date('2026-12-04T12:00:00.000Z');
    expect(elapsedSeconds(start, new Date(start.getTime() + 1599))).toBe(1);
  });
  it('no devuelve tiempo negativo', () => {
    const start = new Date('2026-12-04T12:00:00.000Z');
    expect(elapsedSeconds(start, new Date(start.getTime() - 5000))).toBe(0);
  });
});
