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

  static classifyCheckIn(input: {
    belongsToEvent: boolean;
    eventStatus: string;
    ticketStatus: string | null;
    checkedIn: boolean;
  }): 'invalid' | 'cancelled' | 'not_confirmed' | 'used' | 'allowed' {
    if (!input.belongsToEvent) return 'invalid';
    if (input.eventStatus === 'cancelled') return 'cancelled';
    if (input.ticketStatus !== 'confirmed') return 'not_confirmed';
    if (input.checkedIn) return 'used';
    return 'allowed';
  }
}
