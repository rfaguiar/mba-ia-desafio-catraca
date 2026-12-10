import { describe, expect, test } from 'vitest';
import { backendConfigSchema, webBaseUrlSchema } from './env.js';

describe('webBaseUrlSchema', () => {
  test.each([
    'https://catraca.example',
    'http://127.0.0.1:3000',
    'http://localhost:3000',
  ])('accepts %s', (url) => {
    expect(webBaseUrlSchema.safeParse(url).success).toBe(true);
  });

  test.each([
    'file:///tmp/catraca',
    'http://catraca.example',
    'ftp://127.0.0.1:3000',
  ])('rejects %s', (url) => {
    expect(webBaseUrlSchema.safeParse(url).success).toBe(false);
  });

  test('allows the authorization probe outside production only', () => {
    const common = {
      webBaseUrl: 'http://127.0.0.1:3000',
      databaseUrl: 'postgresql://catraca:catraca@localhost/catraca',
      partnerApiKey: 'catraca-local-partner-api-key-v1',
      gatewayMode: 'simulated',
    };

    expect(
      backendConfigSchema.safeParse({
        ...common,
        nodeEnv: 'test',
        f02AuthzProbeEnabled: 'true',
      }).success,
    ).toBe(true);
    expect(
      backendConfigSchema.safeParse({
        ...common,
        nodeEnv: 'production',
        f02AuthzProbeEnabled: 'true',
      }).success,
    ).toBe(false);
  });

  test('allows the reservation probe outside production only', () => {
    const common = {
      webBaseUrl: 'http://127.0.0.1:3000',
      databaseUrl: 'postgresql://catraca:catraca@localhost/catraca',
      partnerApiKey: 'catraca-local-partner-api-key-v1',
      gatewayMode: 'simulated',
    };

    expect(
      backendConfigSchema.safeParse({
        ...common,
        nodeEnv: 'test',
        f04ReservationProbeEnabled: 'true',
      }).success,
    ).toBe(true);
    expect(
      backendConfigSchema.safeParse({
        ...common,
        nodeEnv: 'production',
        f04ReservationProbeEnabled: 'true',
      }).success,
    ).toBe(false);
  });

  test('configures F08 timeout and preparation probes outside production', () => {
    const common = {
      webBaseUrl: 'http://127.0.0.1:3000',
      databaseUrl: 'postgresql://catraca:catraca@localhost/catraca',
      partnerApiKey: 'catraca-local-partner-api-key-v1',
      gatewayMode: 'simulated',
      cancellationTimeoutMs: '10000',
    };

    const testConfig = backendConfigSchema.safeParse({
      ...common,
      nodeEnv: 'test',
      f08PreparationProbesEnabled: 'true',
    });
    expect(testConfig.success).toBe(true);
    if (!testConfig.success) throw new Error('Expected valid F08 config');
    expect(testConfig.data).toMatchObject({
      cancellationTimeoutMs: 10_000,
      f08PreparationProbesEnabled: true,
    });
    expect(
      backendConfigSchema.safeParse({
        ...common,
        nodeEnv: 'production',
        f08PreparationProbesEnabled: 'true',
      }).success,
    ).toBe(false);
  });

  test('requires a server-side partner API key with at least 32 characters', () => {
    const common = {
      nodeEnv: 'test',
      webBaseUrl: 'http://127.0.0.1:3000',
      databaseUrl: 'postgresql://catraca:catraca@localhost/catraca',
      gatewayMode: 'simulated',
    };

    expect(backendConfigSchema.safeParse(common).success).toBe(false);
    expect(
      backendConfigSchema.safeParse({
        ...common,
        partnerApiKey: 'too-short',
      }).success,
    ).toBe(false);
    const parsed = backendConfigSchema.safeParse({
      ...common,
      partnerApiKey: 'catraca-local-partner-api-key-v1',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) throw new Error('Expected valid partner API key');
    expect(parsed.data.partnerApiKey).toBe(
      'catraca-local-partner-api-key-v1',
    );
  });
});
