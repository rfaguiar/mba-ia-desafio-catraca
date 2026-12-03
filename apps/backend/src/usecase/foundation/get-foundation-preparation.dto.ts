export type FoundationConsumer = 'F02' | 'F03' | 'F04' | 'F06';

export type GetFoundationPreparationInput = {
  consumer: FoundationConsumer;
};

export type GetFoundationPreparationOutput = {
  consumer: FoundationConsumer;
  capabilities: string[];
};

export const foundationCapabilities: Record<FoundationConsumer, string[]> = {
  F02: ['postgresql-migrations', 'seed-accounts'],
  F03: ['postgresql-migrations', 'http-route-registration'],
  F04: [
    'postgresql-transaction',
    'persistent-job-claim',
    'simulated-gateway',
    'fastify-health',
  ],
  F06: [
    'http-route-registration',
    'server-configuration-validation',
    'fastify-health',
  ],
};
