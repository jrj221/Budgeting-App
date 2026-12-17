import { TABLES } from '../../lib/ddb';
import { HttpError } from '../../lib/errors';
import { makeUpdateHandler } from '../../lib/entityHandlers';
import { requireBoundedString } from '../../lib/validation';

function validate(body: Record<string, unknown>): void {
  requireBoundedString(body.name, 'name', 200);
  requireBoundedString(body.color, 'color', 50);
  requireBoundedString(body.icon, 'icon', 100);
  if (typeof body.isGoal !== 'boolean') throw new HttpError(400, 'isGoal is required');
}

export const handler = makeUpdateHandler(TABLES.CATEGORIES, validate);
