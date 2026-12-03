import type { JobRepository } from '../../domain/foundation/job.repository.js';
import type { ProcessPaymentJobUseCase } from '../../usecase/foundation/process-payment-job.usecase.js';

type PaymentJobWorkerOptions = {
  pollIntervalMs: number;
  retryDelayMs: number;
  reportError: (message: string) => void;
};

const DEFAULT_OPTIONS: PaymentJobWorkerOptions = {
  pollIntervalMs: 1_000,
  retryDelayMs: 5_000,
  reportError: (message) => console.error(`[payment-job-worker] ${message}`),
};

export class PaymentJobWorker {
  private running = false;
  private loop: Promise<void> | null = null;

  constructor(
    private readonly jobs: JobRepository,
    private readonly processPaymentJob: ProcessPaymentJobUseCase,
    private readonly options: PaymentJobWorkerOptions = DEFAULT_OPTIONS,
  ) {}

  start(): void {
    if (this.running) return;

    this.running = true;
    this.loop = this.run();
  }

  async stop(): Promise<void> {
    this.running = false;
    await this.loop;
    this.loop = null;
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
      await this.processPaymentJob.execute({ job });
      await this.jobs.complete(job.id, job.attempts, new Date());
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
    return error.message.replaceAll(/\s+/g, ' ').slice(0, 500);
  }

  return 'unknown_worker_error';
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
