import type { PrismaClient } from '../../../../generated/client/client.js';
import type {
  FoundationJob,
  JobRepository,
} from '../../../domain/foundation/job.repository.js';

type FoundationJobRow = {
  id: string;
  kind: string;
  ticket_id: string | null;
  payload: unknown;
  status: string;
  attempts: number;
  available_at: Date;
  locked_at: Date | null;
  lease_expires_at: Date | null;
  completed_at: Date | null;
  last_error: string | null;
  created_at: Date;
};

const DEFAULT_LOCK_TIMEOUT_MS = 5 * 60 * 1000;

export class JobPrismaRepository implements JobRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly lockTimeoutMs = DEFAULT_LOCK_TIMEOUT_MS,
    private readonly claimPaymentJobs = false,
  ) {}

  async claimNext(now: Date): Promise<FoundationJob | null> {
    const staleBefore = new Date(now.getTime() - this.lockTimeoutMs);
    const leaseExpiresAt = new Date(now.getTime() + this.lockTimeoutMs);
    const rows = await this.prisma.$transaction(async (transaction) => {
      return transaction.$queryRaw<FoundationJobRow[]>`
        UPDATE "foundation_jobs"
        SET
          "status" = 'processing',
          "attempts" = "attempts" + 1,
          "locked_at" = ${now},
          "lease_expires_at" = ${leaseExpiresAt},
          "completed_at" = NULL,
          "last_error" = NULL
        WHERE "id" = (
          SELECT "id"
          FROM "foundation_jobs"
          WHERE
            (
              (${this.claimPaymentJobs} = true AND "kind" = 'process_payment')
              OR
              (${this.claimPaymentJobs} = false AND "kind" <> 'process_payment')
            )
            AND (
              ("status" = 'pending' AND "available_at" <= ${now})
              OR (
                "status" = 'processing'
                AND (
                  "lease_expires_at" <= ${now}
                  OR (
                    "lease_expires_at" IS NULL
                    AND "locked_at" <= ${staleBefore}
                  )
                )
              )
            )
          ORDER BY "available_at", "id"
          FOR UPDATE SKIP LOCKED
          LIMIT 1
        )
        RETURNING
          "id",
          "kind",
          "ticket_id",
          "payload",
          "status",
          "attempts",
          "available_at",
          "locked_at",
          "lease_expires_at",
          "completed_at",
          "last_error",
          "created_at"
      `;
    });

    const row = rows[0];
    return row ? toFoundationJob(row) : null;
  }

  async complete(
    id: string,
    attempt: number,
    completedAt: Date,
    gatewayCompletedAt?: Date,
  ): Promise<void> {
    const result = await this.prisma.foundationJob.updateMany({
      where: {
        id,
        attempts: attempt,
        status: 'processing',
      },
      data: {
        status: 'completed',
        lockedAt: null,
        leaseExpiresAt: null,
        completedAt,
        ...(gatewayCompletedAt
          ? { gatewayCompletedAt }
          : {}),
      },
    });
    if (result.count === 1) return;

    const completed = await this.prisma.foundationJob.findUnique({
      where: { id },
      select: {
        attempts: true,
        status: true,
      },
    });
    if (
      completed?.attempts === attempt &&
      completed.status === 'completed'
    ) {
      if (gatewayCompletedAt) {
        await this.prisma.foundationJob.updateMany({
          where: {
            id,
            attempts: attempt,
            status: 'completed',
            gatewayCompletedAt: null,
          },
          data: { gatewayCompletedAt },
        });
      }
      return;
    }

    throw new Error('Foundation job completion rejected an obsolete claim');
  }

  async fail(
    id: string,
    attempt: number,
    error: string,
    availableAt: Date,
  ): Promise<void> {
    const result = await this.prisma.foundationJob.updateMany({
      where: {
        id,
        attempts: attempt,
        status: 'processing',
      },
      data: {
        status: 'pending',
        lockedAt: null,
        leaseExpiresAt: null,
        lastError: error.slice(0, 500),
        availableAt,
      },
    });
    if (result.count !== 1) {
      throw new Error('Foundation job retry rejected an obsolete claim');
    }
  }
}

function toFoundationJob(row: FoundationJobRow): FoundationJob {
  return {
    id: row.id,
    kind: row.kind,
    ticketId: row.ticket_id,
    payload: parsePayload(row.payload),
    status: parseStatus(row.status),
    attempts: row.attempts,
    availableAt: row.available_at,
    lockedAt: row.locked_at,
    leaseExpiresAt: row.lease_expires_at,
    completedAt: row.completed_at,
    lastError: row.last_error,
    createdAt: row.created_at,
  };
}

function parsePayload(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Persisted foundation job payload is invalid');
  }

  return payload as Record<string, unknown>;
}

function parseStatus(status: string): FoundationJob['status'] {
  if (
    status === 'pending' ||
    status === 'processing' ||
    status === 'completed' ||
    status === 'failed'
  ) {
    return status;
  }

  throw new Error('Persisted foundation job status is invalid');
}
