import type { Page } from '@playwright/test';
import { mockAmbienteDeConfiguracao, mockDepositoPixComSucesso } from '../helpers/mocks/mockDeposito.js';

/** Estados da aplicação relevantes para o depósito. */
export class DepositoActions {
  constructor(private readonly page: Page) {}

  /** Disponibiliza a configuração de métodos de pagamento. */
  async configurarPagamentos(): Promise<void> {
    await mockAmbienteDeConfiguracao(this.page);
  }

  /** O gateway gera o PIX com sucesso (desabilitado em pre-prod). */
  async habilitarPix(nomeCliente: string): Promise<void> {
    await mockDepositoPixComSucesso(this.page, { nomeCliente });
  }
}
