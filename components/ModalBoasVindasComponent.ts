import { expect, type Page } from '@playwright/test';
import { BaseComponent } from './BaseComponent.js';

/**
 * Modal em tela cheia "Bem vindo(a)! ... Realize o primeiro depósito", que o app
 * mostra no primeiro carregamento autenticado com saldo zerado — e de novo em
 * toda página nova via storageState (não depende de nenhuma flag persistida).
 */
export class ModalBoasVindasComponent extends BaseComponent {
  constructor(page: Page) {
    super(page, page.getByRole('dialog').filter({ hasText: /bem[- ]?vindo/i }));
  }

  /** Escape fecha o modal (ele tem `data-slot="dialog-close"`) sem afetar a sessão. */
  async fecharSeAberto(): Promise<void> {
    if (!(await this.apareceEm(this.raiz, 3000))) return;
    await this.page.keyboard.press('Escape');
    await expect(this.raiz, 'modal de boas-vindas deveria fechar com Escape').toBeHidden({ timeout: 3000 });
  }
}
