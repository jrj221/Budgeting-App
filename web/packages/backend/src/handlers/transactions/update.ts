import { TABLES } from '../../lib/ddb';
import { HttpError } from '../../lib/errors';
import { makeUpdateHandler } from '../../lib/entityHandlers';
import { requireBoundedAmountCents, requireBoundedString } from '../../lib/validation';

function validate(body: Record<string, unknown>): void {
  if (body.mode !== 'spent' && body.mode !== 'earned') {
    throw new HttpError(400, 'mode must be "spent" or "earned"');
  }
  requireBoundedAmountCents(body.amountCents, 'amountCents');
  requireBoundedString(body.title, 'title', 500);
  requireBoundedString(body.date, 'date', 100);
}

export const handler = makeUpdateHandler(TABLES.TRANSACTIONS, validate);
