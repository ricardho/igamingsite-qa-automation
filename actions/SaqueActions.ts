import type { Page } from '@playwright/test';
import { mockContaBancariaExistente, mockRegistrarContaComSucesso } from '../helpers/mocks/mockSaque.js';

/** Estados da aplicação relevantes para o saque. */
export class SaqueActions {
  constructor(private readonly page: Page) {}

  /** O cliente já tem uma conta bancária. Só tem efeito antes da navegação (ver docs/MOCKS.md seção 8.3). */
  async terContaBancaria(): Promise<void> {
    await mockContaBancariaExistente(this.page);
  }

  /** O backend aceita o cadastro de uma nova conta bancária. */
  async permitirNovaConta(): Promise<void> {
    await mockRegistrarContaComSucesso(this.page);
  }
}
