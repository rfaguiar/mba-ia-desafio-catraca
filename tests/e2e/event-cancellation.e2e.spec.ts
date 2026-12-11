import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test, type Page } from '@playwright/test';

const execFileAsync = promisify(execFile);
const cancellableEventId =
  '00000000-0000-4000-8000-000000001801';
const cancelledEventId =
  '00000000-0000-4000-8000-000000001803';

test.describe('F08 cancellation management', () => {
  test.beforeEach(async () => {
    await execFileAsync(
      'npm',
      [
        'run',
        'prisma:seed:f08-cancellation-fixtures',
        '--workspace',
        '@catraca/backend',
      ],
      {
        cwd: process.cwd(),
        env: process.env,
        shell: process.platform === 'win32',
      },
    );
  });

  test('confirms once and reloads the same URL in terminal state', async ({
    page,
  }) => {
    await login(page);
    await page.goto(`/organizer/events/${cancellableEventId}`);
    const originalUrl = page.url();
    let requests = 0;
    await page.route(
      `**/api/organizer/events/${cancellableEventId}/cancel`,
      async (route) => {
        requests += 1;
        await new Promise((resolve) => setTimeout(resolve, 250));
        await route.continue();
      },
    );

    await page.getByRole('button', { name: 'Cancelar evento' }).click();
    await expect(
      page.getByText('Esta ação é irreversível.'),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Confirmar cancelamento' })
      .click();
    await expect(
      page.getByRole('button', { name: 'Cancelando…' }),
    ).toBeDisabled();

    await expect(page).toHaveURL(originalUrl);
    await expect(
      page.getByRole('heading', { name: 'Evento cancelado' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancelar evento' }))
      .toHaveCount(0);
    expect(requests).toBe(1);
  });

  test('renders a cancelled event without operational controls', async ({
    page,
  }) => {
    await login(page);
    await page.goto(`/organizer/events/${cancelledEventId}`);

    await expect(
      page.getByRole('heading', { name: 'Evento cancelado' }),
    ).toBeVisible();
    await expect(summaryValue(page, 'Vagas disponíveis')).toHaveText('0');
    await expect(summaryValue(page, 'Receita')).toHaveText('R$ 0,00');
    await expect(summaryValue(page, 'Ingressos estornados')).toHaveText('2');
    await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Publicar|Cancelar evento/u }))
      .toHaveCount(0);
    await expect(page.getByRole('button', {
      name: 'Realizar check-in',
    })).toHaveCount(0);
  });

  test('shows the exact cancelled check-in message', async ({ page }) => {
    await login(page);
    await page.goto(`/organizer/events/${cancelledEventId}`);
    await page.getByLabel('Código para teste de check-in F08').fill(
      'F08-CANCELLED-EVENT',
    );
    await page.getByRole('button', { name: 'Verificar check-in' }).click();
    await expect(
      page.getByLabel('Teste de check-in').getByRole('alert'),
    ).toHaveText('Evento cancelado');
  });
});

async function login(page: Page): Promise<void> {
  await page.goto('/login?next=/organizer');
  await page.getByLabel('E-mail').fill('organizer-a@catraca.local');
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/organizer');
}

function summaryValue(page: Page, label: string) {
  return page
    .getByLabel('Resumo do evento cancelado')
    .locator('.event-management-summary div')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('dd');
}
