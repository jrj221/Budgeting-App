import { TABLES } from '../../lib/ddb';
import { makeDeleteHandler } from '../../lib/entityHandlers';

export const handler = makeDeleteHandler(TABLES.TRANSACTIONS);
