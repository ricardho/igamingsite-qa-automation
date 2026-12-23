import type { Page } from '@playwright/test';
import { BaseComponent } from './BaseComponent.js';

/** Modal "Verificação da conta" (onboarding sem botão de fechar). Ver docs/MOCKS.md seção 7.1. */
export class GateVerificacaoComponent extends BaseComponent {
  constructor(page: Page) {
    super(page, page.locator('[aria-labelledby="verification-title"]'));
  }

  async apareceu(): Promise<boolean> {
    return this.apareceEm(this.raiz, 5000);
  }
}
