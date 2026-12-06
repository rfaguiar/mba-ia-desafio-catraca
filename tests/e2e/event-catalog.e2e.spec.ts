import { expect, test, type Page } from '@playwright/test';

test.describe('F03 public event catalog', () => {
  test('shows only published events without owner data', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Eventos disponíveis' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publicado A' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publicado B' })).toBeVisible();
    await expect(page.getByText('Rascunho A')).toHaveCount(0);
    await expect(page.getByText('Cancelado A')).toHaveCount(0);

    const catalog = page.getByRole('region', { name: 'Catálogo público' });
    await expect(catalog).toContainText('Sala de Eventos A');
    await expect(catalog).toContainText('R$ 100,00');
    await expect(catalog).toContainText('7 vagas disponíveis');
    await expect(catalog.locator('time').first()).toContainText(/\d{2}\/\d{2}\/\d{4}/u);

    const html = await page.content();
    expect(html).not.toContain('organizer-a@catraca.local');
    expect(html).not.toContain('organizer-b@catraca.local');
    expect(html).not.toContain('ownerId');
    expect(html).not.toContain('occupiedSeats');
  });

  test('does not expose the authenticated event owner on the catalog', async ({
    page,
  }) => {
    await login(page, 'organizer-a@catraca.local');
    await page.goto('/');

    const html = await page.content();
    expect(html).not.toContain('Organizador A');
    expect(html).not.toContain('organizer-a@catraca.local');
    await expect(page.getByText('Autenticado', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publicado A' })).toBeVisible();
  });
});

async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login?next=/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/');
}
