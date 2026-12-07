import { BadRequestException } from '@nestjs/common';

export const STATS_TIME_ZONE = 'America/Mexico_City';
export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_DAILY_RANGE = 90;

export function parseStatsDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException('La fecha debe tener formato YYYY-MM-DD');
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException('Fecha inválida');
  }

  return date;
}

export function formatStatsDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addStatsDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function getMexicoToday(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: STATS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const getPart = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? '';

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
}
