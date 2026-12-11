import { expect, test, type Page } from '@playwright/test';

test.describe('F02 organizer authorization', () => {
  test('organizer sees only owned resources', async ({ page }) => {
    await login(page, 'organizer-a@catraca.local');

    await page.goto('/organizer');

    await expect(page.getByText('Rascunho A')).toBeVisible();
    await expect(page.getByText('Publicado A')).toBeVisible();
    await expect(page.getByText('Cancelado A')).toBeVisible();
    const html = await page.content();
    expect(html).not.toContain('Publicado B');
    expect(html).not.toContain('00000000-0000-4000-8000-000000000103');
    expect(html).not.toContain('organizer-b@catraca.local');
  });

  test('foreign resource URL is neutral', async ({ page }) => {
    await login(page, 'organizer-a@catraca.local');

    await page.goto(
      '/organizer/events/00000000-0000-4000-8000-000000000103',
    );

    await expect(
      page.getByRole('heading', { name: 'Recurso indisponível' }),
    ).toBeVisible();
    await expect(page.getByText('Publicado B')).not.toBeVisible();
    await expect(page.getByText('organizer-b@catraca.local')).not.toBeVisible();
  });

  test('participant receives access denied without resource data', async ({
    page,
  }) => {
    await login(page, 'participant@catraca.local');

    await page.goto('/organizer');

    await expect(page.getByText('Acesso negado')).toBeVisible();
    await expect(page.getByText('Rascunho A')).not.toBeVisible();
    await expect(page.getByText('Publicado B')).not.toBeVisible();
  });

  test('participant detail URL denies operational access', async ({ page }) => {
    await login(page, 'participant@catraca.local');

    await page.goto(
      '/organizer/events/00000000-0000-4000-8000-000000000101',
    );

    await expect(page.getByText('Acesso negado')).toBeVisible();
    await expect(page.getByText('Painel operacional')).not.toBeVisible();
    await expect(page.getByLabel('Código do ingresso')).not.toBeVisible();
    await expect(page.getByText('Publicado A')).not.toBeVisible();
  });

  test('visitor is redirected to login', async ({ page }) => {
    await page.goto('/organizer');

    await expect(page).toHaveURL(/\/login\?next=%2Forganizer$/u);
  });
});

async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login?next=/organizer');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/organizer');
}
