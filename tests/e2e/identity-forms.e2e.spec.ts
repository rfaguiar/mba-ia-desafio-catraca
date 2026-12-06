import { expect, test, type Page } from '@playwright/test';

test.describe('F02 identity forms', () => {
  test('registration keeps an authenticated identity after reload', async ({
    page,
    context,
  }) => {
    const email = `phase4-${Date.now()}@example.com`;
    const password = 'SenhaSegura123';

    await page.goto('/register');
    await page.getByLabel('Nome').fill('Pessoa da Fase 4');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: 'Criar conta' }).click();

    await expect(page).toHaveURL(/\/$/u);
    await expect(page.getByText('Autenticado', { exact: true })).toBeVisible();
    await page.reload();
    await expect
      .poll(() => authenticatedPrincipal(page))
      .toEqual({
        name: 'Pessoa da Fase 4',
        email,
        role: 'participant',
      });

    const sessionCookie = (await context.cookies()).find(
      (cookie) => cookie.name === 'catraca_session',
    );
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(await page.locator('body').textContent()).not.toContain(password);
    expect(await page.evaluate(() => document.cookie)).not.toContain(
      'catraca_session',
    );
    const storage = await page.evaluate(() => ({
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
    }));
    expect(storage.local).not.toContain(password);
    expect(storage.session).not.toContain(password);
  });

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

  test('short invalid password uses the generic credentials message', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('E-mail').fill('organizer-a@catraca.local');
    await page.getByLabel('Senha').fill('abc');

    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.locator('.form-error')).toHaveText(
      'E-mail ou senha inválidos',
    );
    await expect(page.getByLabel('Senha')).toHaveValue('');
  });

  test('successful login presents the authenticated identity', async ({
    page,
  }) => {
    await page.goto('/login?next=//attacker.example/phishing');
    await page.getByLabel('E-mail').fill('organizer-a@catraca.local');
    await page.getByLabel('Senha').fill('Catraca123!');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL(/\/$/u);
    await expect(page.getByText('Autenticado', { exact: true })).toBeVisible();
    await expect
      .poll(() => authenticatedPrincipal(page))
      .toEqual({
        name: 'Organizador A',
        email: 'organizer-a@catraca.local',
        role: 'organizer',
      });
  });

  test('malformed return destination falls back without crashing', async ({
    page,
  }) => {
    await page.goto('/login?next=%2F%09%2F%5B');

    await expect(page.getByRole('heading', { name: 'Entre na sua conta' }))
      .toBeVisible();
  });

  test('logout revokes the session before leaving the authenticated page', async ({
    page,
  }) => {
    await page.goto('/login?next=/');
    await page.getByLabel('E-mail').fill('participant@catraca.local');
    await page.getByLabel('Senha').fill('Catraca123!');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Autenticado', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();

    await expect(page).toHaveURL(/\/login$/u);
    await page.goto('/organizer');
    await expect(page).toHaveURL(/\/login\?next=%2Forganizer$/u);
    await expect(page.getByText('Autenticado', { exact: true })).not.toBeVisible();
  });
});

async function authenticatedPrincipal(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/auth/session');
    if (!response.ok) return null;
    const body = await response.json();
    return body.user
      ? {
          name: body.user.name,
          email: body.user.email,
          role: body.user.role,
        }
      : null;
  });
}
