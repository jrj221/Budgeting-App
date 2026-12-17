import type { SyncEntity, SyncTable } from '../lib/supabase';

/**
 * Queued writes awaiting upload. Upserts carry the full entity (last write wins), so replay is
 * idempotent and order-independent per entity; deletes are idempotent too.
 */
export type OutboxEntry =
  | { id: string; table: SyncTable; kind: 'upsert'; entity: SyncEntity }
  | { id: string; table: SyncTable; kind: 'delete'; entityId: string };
