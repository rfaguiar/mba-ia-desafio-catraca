export type FoundationJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type FoundationJob = {
  id: string;
  kind: string;
  payload: Record<string, unknown>;
  status: FoundationJobStatus;
  attempts: number;
  availableAt: Date;
  lockedAt: Date | null;
  completedAt: Date | null;
  lastError: string | null;
};

export interface JobRepository {
  claimNext(now: Date): Promise<FoundationJob | null>;
  complete(id: string, completedAt: Date): Promise<void>;
  fail(id: string, error: string, availableAt: Date): Promise<void>;
}
