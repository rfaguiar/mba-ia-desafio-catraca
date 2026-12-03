import type { HttpRoute } from '../types.js';
import type { GetFoundationPreparationHandler } from './get-foundation-preparation.handler.js';

export type FoundationHttpDeps = {
  getFoundationPreparationHandler?: GetFoundationPreparationHandler;
};

export function foundationRoutes(dependencies: FoundationHttpDeps): HttpRoute[] {
  if (!dependencies.getFoundationPreparationHandler) return [];

  return [
    {
      method: 'GET',
      path: '/api/foundation/preparation',
      handler: dependencies.getFoundationPreparationHandler,
    },
  ];
}
