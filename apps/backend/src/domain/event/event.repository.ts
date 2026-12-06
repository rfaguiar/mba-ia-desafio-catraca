import type { Event } from './event.entity.js';

export interface EventRepository {
  findById(id: string): Promise<Event | null>;
  findByIdForUpdate(id: string, ownerId: string): Promise<Event | null>;
  save(event: Event): Promise<void>;
  update(event: Event): Promise<void>;
  delete(id: string): Promise<void>;
}
