import type {
  FoundationJob,
  JobRepository,
} from '../../domain/foundation/job.repository.js';

export type PaymentJobWorkerOptions = {
  concurrency: number;
  pollIntervalMs: number;
  retryDelayMs: number;
  reportError: (message: string) => void;
};

type PaymentJobProcessor = {
  execute(input: { job: FoundationJob }): Promise<unknown>;
};

const DEFAULT_OPTIONS: PaymentJobWorkerOptions = {
  concurrency: 8,
  pollIntervalMs: 1_000,
  retryDelayMs: 5_000,
  reportError: (message) => console.error(`[payment-job-worker] ${message}`),
};

export class PaymentJobWorker {
  private running = false;
  private loops: Promise<void>[] = [];
  private readonly options: PaymentJobWorkerOptions;

  constructor(
    private readonly jobs: JobRepository,
    private readonly processor: PaymentJobProcessor,
    options: Partial<PaymentJobWorkerOptions> = {},
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  start(): void {
    if (this.running) return;

    this.running = true;
    this.loops = Array.from(
      { length: this.options.concurrency },
      () => this.run(),
    );
  }

  async stop(): Promise<void> {
    this.running = false;
    await Promise.all(this.loops);
    this.loops = [];
  }

  isRunning(): boolean {
    return this.running;
  }

  private async run(): Promise<void> {
    while (this.running) {
      try {
        const processed = await this.processNext();
        if (!processed) {
          await wait(this.options.pollIntervalMs);
        }
      } catch (error) {
        this.options.reportError(sanitizeError(error));
        await wait(this.options.pollIntervalMs);
      }
    }
  }

  private async processNext(): Promise<boolean> {
    const job = await this.jobs.claimNext(new Date());
    if (!job) return false;

    try {
      await this.processor.execute({ job });
      const completedAt = new Date();
      await this.jobs.complete(
        job.id,
        job.attempts,
        completedAt,
        job.kind === 'process_payment' ? completedAt : undefined,
      );
      return true;
    } catch (error) {
      this.options.reportError(sanitizeError(error));
      await this.jobs.fail(
        job.id,
        job.attempts,
        sanitizeError(error),
        new Date(Date.now() + this.options.retryDelayMs),
      );
      return true;
    }
  }
}

function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message
      .replaceAll(/\b\d{16}\b/gu, '[REDACTED_CARD]')
      .replaceAll(/\s+/gu, ' ')
      .slice(0, 500);
  }

  return 'unknown_worker_error';
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
