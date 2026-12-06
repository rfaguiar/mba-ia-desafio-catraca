import { expect, test } from '@playwright/test';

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
});
