import type { DatabaseHealthGateway } from '../../domain/health/database-health.gateway.js';
import type { GetHealthInput, GetHealthOutput } from './get-health.dto.js';

export class GetHealthUseCase {
  constructor(
    private readonly databaseHealth: DatabaseHealthGateway,
    private readonly workerIsRunning: () => boolean,
  ) {}

  async execute(_input: GetHealthInput): Promise<GetHealthOutput> {
    const database = await this.databaseHealth.check();

    if (database === 'unreachable' || !this.workerIsRunning()) {
      return { error: 'service_not_ready' };
    }

    return {
      status: 'ok',
      database: 'ok',
      worker: 'running',
      gateway: 'simulated',
    };
  }
}
