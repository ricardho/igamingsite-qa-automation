import type { Locator, Page } from '@playwright/test';
import { BaseComponent } from './BaseComponent.js';

/**
 * Seletor dos modais próprios do app (Radix Dialog). Precisa de duas exclusões,
 * ambas por drift do ambiente de pre-prod (ver docs/MOCKS.md):
 *  - `data-slot="dialog-content"` exclui o modal novo de "Verificação da
 *    conta", que também tem role="dialog" mas não é um Radix Dialog.
 *  - `:not([aria-hidden="true"])` exclui a instância antiga que o Radix deixa
 *    no DOM por um instante (saindo, com aria-hidden) quando o conteúdo do
 *    modal muda para uma nova tela (ex.: cadastro -> sucesso, depósito ->
 *    QR gerado) — sem isso, o locator casa duas instâncias ao mesmo tempo.
 */
export const SELETOR_DIALOG_APP = '[role="dialog"][data-slot="dialog-content"]:not([aria-hidden="true"])';

/** Modal do app atualmente aberto (cadastro, login, depósito, saque...). */
export class ModalComponent extends BaseComponent {
  constructor(page: Page, raiz: Locator = page.locator(SELETOR_DIALOG_APP)) {
    super(page, raiz);
  }

  async aguardarAbrir(timeout?: number): Promise<void> {
    await this.raiz.waitFor({ state: 'visible', timeout });
  }
}
