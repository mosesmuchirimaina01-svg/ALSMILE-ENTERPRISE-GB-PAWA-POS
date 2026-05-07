/**
 * Financial calculation utilities to prevent floating-point precision errors.
 * All monetary calculations should use these functions.
 */

/** Round a monetary value to 2 decimal places using integer math */
export function money(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Add two monetary values safely */
export function moneyAdd(a: number, b: number): number {
  return Math.round((a * 100 + b * 100)) / 100;
}

/** Subtract two monetary values safely */
export function moneySub(a: number, b: number): number {
  return Math.round((a * 100 - b * 100)) / 100;
}

/** Multiply a monetary value by a factor (e.g., quantity) */
export function moneyMul(amount: number, factor: number): number {
  return Math.round(amount * factor * 100) / 100;
}

/** Calculate percentage of a monetary value */
export function moneyPercent(amount: number, percent: number): number {
  return Math.round((amount * percent) / 100 * 100) / 100;
}

/** Format money for display */
export function formatMoney(value: number): string {
  return money(value).toFixed(2);
}

/** Format money with KES prefix */
export function formatKES(value: number): string {
  return `KES ${money(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
