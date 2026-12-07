export type FoundationJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type FoundationJob = {
  id: string;
  kind: string;
  ticketId: string | null;
  payload: Record<string, unknown>;
  status: FoundationJobStatus;
  attempts: number;
  availableAt: Date;
  lockedAt: Date | null;
  leaseExpiresAt: Date | null;
  completedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
};

export interface JobRepository {
  claimNext(now: Date): Promise<FoundationJob | null>;
  complete(
    id: string,
    attempt: number,
    completedAt: Date,
    gatewayCompletedAt?: Date,
  ): Promise<void>;
  fail(
    id: string,
    attempt: number,
    error: string,
    availableAt: Date,
  ): Promise<void>;
}
