import type { OperationalSnapshot } from './operational-snapshot.vo.js';

export interface EventOperationsQueries {
  getSnapshot(
    eventId: string,
    ownerId: string,
  ): Promise<OperationalSnapshot | null>;
}
