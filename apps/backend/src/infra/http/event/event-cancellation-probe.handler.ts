import { z } from 'zod';
import type {
  EventQueries,
  OperationalEventQueries,
} from '../../../domain/event/event.queries.js';
import { toCancelledEventSnapshotOutput } from '../../../usecase/event/get-cancelled-event-snapshot.dto.js';
import { classifyCancelledTicketCheckIn } from '../../../usecase/ticket/classify-cancelled-ticket-check-in.dto.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const checkInSchema = z.object({ code: z.string().min(1) }).strict();

export class ListPartnerCatalogProbeHandler implements Handler {
  constructor(private readonly queries: OperationalEventQueries) {}

  async handle(): Promise<HttpResponse> {
    const events = await this.queries.listAvailableForCatalog();
    return { status: 200, body: events };
  }
}

export class GetOperationalSnapshotProbeHandler implements Handler {
  constructor(
    private readonly queries: EventQueries & OperationalEventQueries,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const actorId = request.principal?.id;
    const eventId = request.params['eventId'] ?? '';
    if (!actorId || !await this.queries.getOwned(eventId, actorId)) {
      return { status: 404, body: { error: 'not_found' } };
    }
    const snapshot = await this.queries.getCancelledOperationalSnapshot(
      eventId,
    );
    if (!snapshot) return { status: 404, body: { error: 'not_found' } };
    return {
      status: 200,
      body: toCancelledEventSnapshotOutput(snapshot),
    };
  }
}

export class CheckInProbeHandler implements Handler {
  constructor(
    private readonly queries: EventQueries & OperationalEventQueries,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const eventId = request.params['eventId'] ?? '';
    const actorId = request.principal?.id;
    if (!actorId) return { status: 401, body: { error: 'unauthenticated' } };
    const event = await this.queries.getOwned(eventId, actorId);
    if (!event) return { status: 404, body: { error: 'not_found' } };
    const body = checkInSchema.parse(request.body);
    const ticket = await this.queries.findCheckInTicket(eventId, body.code);
    const output = classifyCancelledTicketCheckIn({
      ...ticket,
      eventStatus: event.status,
      ticketStatus: ticket.status,
    });
    return {
      status: output.status,
      body: { message: output.message },
    };
  }
}
