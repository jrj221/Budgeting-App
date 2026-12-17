import { HttpError } from './errors';

const MAX_SAFE_AMOUNT_CENTS = 1_000_000_000_00; // $1B in cents

export function requireBoundedString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new HttpError(400, `${field} is required`);
  }
  if (value.length > maxLength) {
    throw new HttpError(400, `${field} must be at most ${maxLength} characters`);
  }
  return value;
}

export function requireBoundedAmountCents(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new HttpError(400, `${field} must be a finite integer`);
  }
  if (Math.abs(value) > MAX_SAFE_AMOUNT_CENTS) {
    throw new HttpError(400, `${field} is out of range`);
  }
  return value;
}
