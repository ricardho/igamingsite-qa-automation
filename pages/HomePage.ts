import type { Page } from '@playwright/test';
import { ModalBoasVindasComponent } from '../components/ModalBoasVindasComponent.js';
import { passo } from '../support/relatorio.js';
import { BasePage } from './BasePage.js';

/** Home do site — ponto de entrada das sessões já autenticadas via storageState. */
export class HomePage extends BasePage {
  readonly modalBoasVindas: ModalBoasVindasComponent;

  constructor(page: Page) {
    super(page);
    this.modalBoasVindas = new ModalBoasVindasComponent(page);
  }

  /**
   * Abre a home já autenticada (storageState carregado pelo project) e só
   * retorna quando o header refletir a sessão.
   */
  async abrirComSessaoAtiva(): Promise<void> {
    await passo('Abrir home com sessão autenticada', async () => {
      await this.page.goto('/');
      await this.modalBoasVindas.fecharSeAberto();
      await this.header.aguardarSessaoAutenticada();
    });
  }
}
