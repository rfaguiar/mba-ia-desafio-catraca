import {
  foundationCapabilities,
  type GetFoundationPreparationInput,
  type GetFoundationPreparationOutput,
} from './get-foundation-preparation.dto.js';

export class GetFoundationPreparationUseCase {
  async execute(
    input: GetFoundationPreparationInput,
  ): Promise<GetFoundationPreparationOutput> {
    return {
      consumer: input.consumer,
      capabilities: [...foundationCapabilities[input.consumer]],
    };
  }
}
