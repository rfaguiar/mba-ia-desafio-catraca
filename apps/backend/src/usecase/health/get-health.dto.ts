export type GetHealthInput = Record<string, never>;

export type GetHealthOutput =
  | {
      status: 'ok';
      database: 'ok';
      worker: 'running';
      gateway: 'simulated';
    }
  | {
      error: 'service_not_ready';
    };
