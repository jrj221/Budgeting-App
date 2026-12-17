import { TABLES } from '../../lib/ddb';
import { HttpError } from '../../lib/errors';
import { makeUpdateHandler } from '../../lib/entityHandlers';
import { requireBoundedAmountCents, requireBoundedString } from '../../lib/validation';

function validate(body: Record<string, unknown>): void {
  requireBoundedString(body.name, 'name', 200);
  requireBoundedAmountCents(body.targetCents, 'targetCents');
  requireBoundedString(body.categoryId, 'categoryId', 200);
  if (body.creationMode !== 'fromWeekly' && body.creationMode !== 'fromWeeks' && body.creationMode !== 'noLimit') {
    throw new HttpError(400, 'creationMode must be "fromWeekly", "fromWeeks", or "noLimit"');
  }
}

export const handler = makeUpdateHandler(TABLES.GOALS, validate);
