export interface PasswordHasherGateway {
  hash(password: string): Promise<string>;
  verify(password: string, passwordHash: string): Promise<boolean>;
  verifyDummy(password: string): Promise<boolean>;
}
