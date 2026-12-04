import { describe, expect, test, vi } from 'vitest';
import { argon2i, hash } from 'argon2';
import { Argon2PasswordGateway } from './argon2-password.gateway.js';

describe('Argon2PasswordGateway', () => {
  test('hashes and verifies a password without storing plaintext', async () => {
    const gateway = await Argon2PasswordGateway.create({
      memoryCost: 1_024,
      timeCost: 1,
      parallelism: 1,
    });

    const password = 'SenhaSegura123';
    const passwordHash = await gateway.hash(password);

    expect(passwordHash).toMatch(/^\$argon2id\$/);
    expect(passwordHash).not.toContain(password);
    await expect(gateway.verify(password, passwordHash)).resolves.toBe(true);
  });

  test('uses injected adaptive parameters and rejects a different password', async () => {
    const gateway = await Argon2PasswordGateway.create({
      memoryCost: 2_048,
      timeCost: 2,
      parallelism: 1,
    });

    const passwordHash = await gateway.hash('SenhaSegura123');

    expect(passwordHash).toContain('$m=2048,t=2,p=1$');
    await expect(
      gateway.verify('SenhaIncorreta123', passwordHash),
    ).resolves.toBe(false);
  });

  test('performs the same adaptive comparison path for unknown users', async () => {
    const gateway = await Argon2PasswordGateway.create({
      memoryCost: 1_024,
      timeCost: 1,
      parallelism: 1,
    });

    const hashSpy = vi.spyOn(gateway, 'hash');
    await expect(gateway.verifyDummy('SenhaSegura123')).resolves.toBe(false);
    await expect(gateway.verifyDummy('catraca-dummy-password')).resolves.toBe(
      true,
    );
    expect(hashSpy).not.toHaveBeenCalled();
  });

  test('treats malformed stored hashes as non-matching credentials', async () => {
    const gateway = await Argon2PasswordGateway.create({
      memoryCost: 1_024,
      timeCost: 1,
      parallelism: 1,
    });

    await expect(
      gateway.verify('SenhaSegura123', 'not-an-argon2-hash'),
    ).resolves.toBe(false);
    await expect(
      gateway.verify('SenhaSegura123', '$argon2id$broken'),
    ).resolves.toBe(false);
    await expect(
      gateway.verify(
        'SenhaSegura123',
        '$argon2id$v=19$m=65536,t=3,p=4$bad$bad',
      ),
    ).resolves.toBe(false);
    await expect(
      gateway.verify(
        'SenhaSegura123',
        '$argon2id$v=19$m=0,t=1,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      ),
    ).resolves.toBe(false);
  });

  test('rejects valid hashes from unsupported Argon2 variants', async () => {
    const password = 'SenhaSegura123';
    const passwordHash = await hash(password, {
      type: argon2i,
      memoryCost: 1_024,
      timeCost: 1,
      parallelism: 1,
    });
    const gateway = await Argon2PasswordGateway.create({
      memoryCost: 1_024,
      timeCost: 1,
      parallelism: 1,
    });

    await expect(gateway.verify(password, passwordHash)).resolves.toBe(false);
  });

  test('rejects non-canonical PHC encoding and invalid parameter ranges', async () => {
    const gateway = await Argon2PasswordGateway.create({
      memoryCost: 1_024,
      timeCost: 1,
      parallelism: 1,
    });
    const passwordHash = await gateway.hash('SenhaSegura123');

    await expect(
      gateway.verify('SenhaSegura123', `${passwordHash}A`),
    ).resolves.toBe(false);
    await expect(
      gateway.verify(
        'SenhaSegura123',
        passwordHash.replace('m=1024', 'm=01024').replace('t=1', 't=01'),
      ),
    ).resolves.toBe(false);
    await expect(
      gateway.verify(
        'SenhaSegura123',
        '$argon2id$v=19$m=8,t=1,p=2$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      ),
    ).resolves.toBe(false);
    await expect(
      gateway.verify(
        'SenhaSegura123',
        '$argon2id$v=19$m=4294967296,t=1,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      ),
    ).resolves.toBe(false);
  });
});
