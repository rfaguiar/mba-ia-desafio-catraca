import { expect, test, type Page } from '@playwright/test';

test.describe('F03 event management', () => {
  test('creates, publishes and reloads a stable event URL', async ({ page }) => {
    await login(page, 'organizer-a@catraca.local');
    await page.goto('/organizer/events/new');

    await page.getByLabel('Nome').fill(`Workshop E2E ${Date.now()}`);
    await page
      .getByLabel('Início')
      .fill('2027-01-20T21:00');
    await page.getByLabel('Local').fill('Sala E2E');
    await page.getByLabel('Lotação').fill('10');
    await page.getByLabel('Preço em reais').fill('100,00');
    await page.getByRole('button', { name: 'Criar evento' }).click();

    await expect(page).toHaveURL(
      /\/organizer\/events\/[0-9a-f-]{36}$/u,
    );
    await expect(page.getByText('Rascunho')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar' })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('100,00');

    let publicationRequests = 0;
    await page.route(
      /\/api\/organizer\/events\/[^/]+\/publish$/u,
      async (route) => {
        publicationRequests += 1;
        await new Promise((resolve) => setTimeout(resolve, 300));
        await route.continue();
      },
    );
    const publishButton = page.getByRole('button', { name: 'Publicar' });
    await publishButton.click();
    await expect(
      page.getByRole('button', { name: 'Publicando…' }),
    ).toBeDisabled();
    await expect(page.getByText('Publicado')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Publicar|Publicando/ }),
    ).toHaveCount(0);
    expect(publicationRequests).toBe(1);

    await page.reload();
    await expect(page.getByText('Publicado')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar' })).toHaveCount(0);
  });
});

async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login?next=/organizer/events/new');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/organizer/events/new');
}
