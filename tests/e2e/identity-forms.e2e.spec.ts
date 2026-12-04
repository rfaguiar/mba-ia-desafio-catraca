import { expect, test } from '@playwright/test';

test.describe('F02 identity forms', () => {
  test('invalid registration preserves only non-sensitive fields', async ({
    page,
  }) => {
    await page.goto('/register');

    await page.getByLabel('Nome').fill('Nova Pessoa');
    await page.getByLabel('E-mail').fill('email-invalido');
    await page.getByLabel('Senha').fill('SenhaSegura123');
    await page.getByRole('button', { name: 'Criar conta' }).click();

    await expect(page).toHaveURL(/\/register$/u);
    await expect(page.getByLabel('Nome')).toHaveValue('Nova Pessoa');
    await expect(page.getByLabel('E-mail')).toHaveValue('email-invalido');
    await expect(page.getByLabel('Senha')).toHaveValue('');
    await expect(page.locator('.form-error')).toContainText(
      'Confira os campos destacados',
    );
  });

  test('login failures use the same generic message', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('E-mail').fill('organizer-a@catraca.local');
    await page.getByLabel('Senha').fill('SenhaIncorreta123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    const wrongPasswordMessage = await page
      .locator('.form-error')
      .textContent();

    await page.getByLabel('E-mail').fill('nao-existe@example.com');
    await page.getByLabel('Senha').fill('SenhaIncorreta123');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.locator('.form-error')).toHaveText(
      'E-mail ou senha inválidos',
    );
    await expect(page.locator('.form-error')).toHaveText(
      wrongPasswordMessage ?? '',
    );
    await expect(page.getByLabel('E-mail')).toHaveValue(
      'nao-existe@example.com',
    );
    await expect(page.getByLabel('Senha')).toHaveValue('');
  });
});
