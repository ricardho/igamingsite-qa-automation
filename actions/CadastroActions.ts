import type { Page } from '@playwright/test';
import { mockCadastroComErro, mockCadastroComSucesso } from '../helpers/mocks/mockCadastroApi.js';
import { mockConsultaCpfSucesso, mockCpfMenorDeIdade } from '../helpers/mocks/mockCpfValidation.js';
import type { DadosCadastro } from '../helpers/testData.js';

/** Estados da aplicação relevantes para o cadastro. */
export class CadastroActions {
  constructor(private readonly page: Page) {}

  /** CPF válido e maior de idade: o cadastro será aceito. */
  async permitir(dados: DadosCadastro): Promise<void> {
    await mockConsultaCpfSucesso(this.page, dados);
    await mockCadastroComSucesso(this.page);
  }

  /** CPF válido, mas o backend recusa o cadastro com a mensagem informada. */
  async rejeitar(dados: DadosCadastro, message: string): Promise<void> {
    await mockConsultaCpfSucesso(this.page, dados);
    await mockCadastroComErro(this.page, { status: 422, message });
  }

  /**
   * CPF de menor de idade. O front-end não bloqueia no client-side ao detectar
   * `menorDeIdade`: o bloqueio real acontece via erro do POST de cadastro, com
   * mensagem inferida (ver docs/MOCKS.md).
   */
  async rejeitarMenorDeIdade(dados: DadosCadastro, message: string): Promise<void> {
    await mockCpfMenorDeIdade(this.page, dados);
    await mockCadastroComErro(this.page, { status: 422, message });
  }
}
