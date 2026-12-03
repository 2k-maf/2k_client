import { describe, expect, it } from 'vitest';
import { entryFeeFromApi, entryFeeToPayload, formatEntryFee } from './tournamentVenue';

describe('entryFeeFromApi', () => {
  it('число — текст поля, інакше порожньо', () => {
    expect(entryFeeFromApi(20)).toBe('20');
    expect(entryFeeFromApi(7.5)).toBe('7.5');
    expect(entryFeeFromApi(0)).toBe('0');
    for (const value of [null, undefined, '', 'abc', NaN, {}]) expect(entryFeeFromApi(value)).toBe('');
  });
});

describe('entryFeeToPayload', () => {
  it('текст поля — число, кома теж працює', () => {
    expect(entryFeeToPayload('20')).toBe(20);
    expect(entryFeeToPayload(' 7,5 ')).toBe(7.5);
    expect(entryFeeToPayload('0')).toBe(0);
  });
  it('порожнє, від’ємне чи не число — null', () => {
    for (const value of ['', '   ', '-1', 'abc']) expect(entryFeeToPayload(value)).toBeNull();
  });
  it('круговий обмін з API не змінює значення', () => {
    for (const fee of [0, 20, 7.5]) expect(entryFeeToPayload(entryFeeFromApi(fee))).toBe(fee);
    expect(entryFeeToPayload(entryFeeFromApi(null))).toBeNull();
  });
});

describe('formatEntryFee', () => {
  it('долари, копійки, нуль — безкоштовно, порожнє — нічого', () => {
    expect(formatEntryFee(20)).toBe('$20');
    expect(formatEntryFee(7.5)).toBe('$7.50');
    expect(formatEntryFee(0)).toBe('безкоштовно');
    expect(formatEntryFee(null)).toBe('');
    expect(formatEntryFee(undefined)).toBe('');
  });
});
