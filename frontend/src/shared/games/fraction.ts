// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
// Exact fractions for number puzzles. 8 / (3 - 8 / 3) is 24, but in decimals it is
// 23.99999999999999, so puzzle answers are never checked with plain division.

export interface Fraction {
  /** Numerator; carries the sign. */
  n: number;
  /** Denominator, always above zero. */
  d: number;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x || 1;
}

/** A fraction in lowest terms, or null when the bottom is zero. */
export function fraction(n: number, d = 1): Fraction | null {
  if (d === 0) return null;
  const sign = d < 0 ? -1 : 1;
  const common = gcd(n, d);
  // `|| 0` turns -0 into 0, so equal values always compare equal.
  return { n: (sign * n) / common || 0, d: (sign * d) / common };
}

export type MathSign = "+" | "-" | "*" | "/";
export const MATH_SIGNS: readonly MathSign[] = ["+", "-", "*", "/"];

/** Null only when dividing by zero. */
export function combine(a: Fraction, sign: MathSign, b: Fraction): Fraction | null {
  switch (sign) {
    case "+":
      return fraction(a.n * b.d + b.n * a.d, a.d * b.d);
    case "-":
      return fraction(a.n * b.d - b.n * a.d, a.d * b.d);
    case "*":
      return fraction(a.n * b.n, a.d * b.d);
    case "/":
      return fraction(a.n * b.d, a.d * b.n);
  }
}

export function isWhole(value: Fraction, whole: number): boolean {
  return value.d === 1 && value.n === whole;
}

/** "24", "-3" or "8/3". */
export function fractionText(value: Fraction): string {
  return value.d === 1 ? String(value.n) : `${value.n}/${value.d}`;
}
