import { describe, expect, it } from 'vitest';
import {
  calculateTotalCents,
  centsToRupeesInput,
  formatCurrencyCents,
  fromDateTimeLocalValue,
  rupeesToCents,
  toDateTimeLocalValue,
} from './format';

describe('format utilities (INR currency & timezone round-trip)', () => {
  it('formats integer cents into INR currency using Intl.NumberFormat', () => {
    expect(formatCurrencyCents(150000)).toBe('₹1,500.00');
    expect(formatCurrencyCents(0)).toBe('₹0.00');
    expect(formatCurrencyCents(4999)).toBe('₹49.99');
  });

  it('converts rupee strings to exact integer cents without floating-point errors', () => {
    expect(rupeesToCents('1500')).toBe(150000);
    expect(rupeesToCents('19.99')).toBe(1999);
    expect(rupeesToCents('0')).toBe(0);
    expect(rupeesToCents('-10')).toBeNull();
    expect(rupeesToCents('12.345')).toBeNull();
    expect(rupeesToCents('abc')).toBeNull();
    expect(centsToRupeesInput(150000)).toBe('1500');
    expect(centsToRupeesInput(4999)).toBe('49.99');
  });

  it('computes minor-unit booking totals accurately', () => {
    expect(calculateTotalCents(150000, 3)).toBe(450000);
  });

  it('round-trips ISO UTC timestamps to local datetime-local values consistently', () => {
    const originalIso = '2027-03-15T14:30:00.000Z';
    const localInput = toDateTimeLocalValue(originalIso);
    const roundTrippedIso = fromDateTimeLocalValue(localInput);
    expect(roundTrippedIso).toBe(originalIso);
  });
});
