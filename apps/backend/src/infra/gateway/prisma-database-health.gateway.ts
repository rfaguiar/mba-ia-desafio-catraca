import type { PrismaClient } from '../../../generated/client/client.js';
import type { DatabaseHealthGateway } from '../../domain/health/database-health.gateway.js';

export class PrismaDatabaseHealthGateway implements DatabaseHealthGateway {
  constructor(private readonly prisma: PrismaClient) {}

  async check(): Promise<'ok' | 'unreachable'> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'ok';
    } catch {
      return 'unreachable';
    }
  }
}
