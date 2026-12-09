// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CopyTicketCode } from './copy-ticket-code';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('copy ticket code', () => {
  test('copies the complete code after keyboard activation', async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);
    render(createElement(CopyTicketCode, { code: 'F05CONF01' }));
    const button = screen.getByRole('button', { name: 'Copiar código' });

    button.focus();
    await user.keyboard('{Enter}');

    expect(writeText).toHaveBeenCalledWith('F05CONF01');
    expect(
      screen.getByRole('status', { name: 'Resultado da cópia' }).textContent,
    ).toBe('Código copiado');
    const input = screen.getByRole('textbox', {
      name: 'Código do ingresso',
    }) as HTMLInputElement;
    expect(input.value).toBe('F05CONF01');
  });

  test('selects the retained code for manual copying after failure', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('clipboard denied'),
    );
    render(createElement(CopyTicketCode, { code: 'F05CONF01' }));
    const input = screen.getByRole('textbox', {
      name: 'Código do ingresso',
    }) as HTMLInputElement;
    const button = screen.getByRole('button', { name: 'Copiar código' });

    button.focus();
    await user.keyboard('{Enter}');

    expect(
      screen.getByRole('status', { name: 'Resultado da cópia' }).textContent,
    ).toBe(
      'Não foi possível copiar. Selecione o código manualmente.',
    );
    expect((input as HTMLInputElement).value).toBe('F05CONF01');
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(9);
  });
});
