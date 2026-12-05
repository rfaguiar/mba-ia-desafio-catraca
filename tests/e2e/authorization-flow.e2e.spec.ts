import { expect, test, type Page } from '@playwright/test';

test.describe('F02 organizer authorization', () => {
  test('organizer sees only owned resources', async ({ page }) => {
    await login(page, 'organizer-a@catraca.local');

    await page.goto('/organizer');

    await expect(page.getByText('Recurso de preparação A')).toBeVisible();
    const visibleText = await page.locator('body').innerText();
    expect(visibleText).not.toContain('Recurso de preparação B');
    expect(visibleText).not.toContain('f02-resource-b');
    expect(visibleText).not.toContain('organizer-b@catraca.local');
  });

  test('foreign resource URL is neutral', async ({ page }) => {
    await login(page, 'organizer-a@catraca.local');

    await page.goto('/organizer/events/f02-resource-b');

    await expect(
      page.getByRole('heading', { name: 'Recurso indisponível' }),
    ).toBeVisible();
    await expect(page.getByText('Recurso de preparação B')).not.toBeVisible();
    await expect(page.getByText('organizer-b@catraca.local')).not.toBeVisible();
  });

  test('participant receives access denied without resource data', async ({
    page,
  }) => {
    await login(page, 'participant@catraca.local');

    await page.goto('/organizer');

    await expect(page.getByText('Acesso negado')).toBeVisible();
    await expect(page.getByText('Recurso de preparação A')).not.toBeVisible();
    await expect(page.getByText('Recurso de preparação B')).not.toBeVisible();
  });

  test('participant detail URL redirects to login', async ({ page }) => {
    await login(page, 'participant@catraca.local');

    await page.goto('/organizer/events/f02-resource-a');

    await expect(page).toHaveURL(
      /\/login\?next=%2Forganizer%2Fevents%2Ff02-resource-a$/u,
    );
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
