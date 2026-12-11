import type { OperationalSnapshot } from './operational-snapshot.vo.js';

export interface EventOperationsQueries {
  isOwned(eventId: string, ownerId: string): Promise<boolean>;
  getSnapshot(
    eventId: string,
    ownerId: string,
  ): Promise<OperationalSnapshot | null>;
}
