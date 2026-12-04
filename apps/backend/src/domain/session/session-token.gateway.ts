export interface SessionTokenGateway {
  generate(): string;
  hash(rawToken: string): string;
}
