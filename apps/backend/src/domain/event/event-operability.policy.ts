export class EventOperabilityPolicy {
  static canEdit(status: string): boolean {
    return status !== 'cancelled';
  }

  static canPublish(status: string): boolean {
    return status === 'draft';
  }

  static canSell(status: string): boolean {
    return status === 'published';
  }

  static canCheckIn(status: string): boolean {
    return status === 'published';
  }
}
