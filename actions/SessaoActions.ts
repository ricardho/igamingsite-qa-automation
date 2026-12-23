import type { Page } from '@playwright/test';
import { bloquearRuidoDeTerceiros } from '../helpers/mocks/blockRuidoTerceiros.js';
import { mockSessaoAutenticada } from '../helpers/mocks/mockSessao.js';
import { DADOS_SESSAO_MOCKADA, type DadosCadastro } from '../helpers/testData.js';
import { HomePage } from '../pages/HomePage.js';

/** Coloca a aplicação no estado autenticado sem passar pelos formulários de cadastro/login. */
export class SessaoActions {
  constructor(private readonly page: Page) {}

  /** O backend passa a reconhecer a sessão deste usuário. Não navega. */
  async reconhecer(dados: DadosCadastro): Promise<void> {
    await mockSessaoAutenticada(this.page, dados);
  }

  /**
   * Abre a home autenticada SEM repetir a jornada visual de cadastro+login: o
   * `page` já chega com o storageState gerado uma única vez pelo project de
   * setup (ver playwright.config.ts). Só falta re-registrar os mocks de rede —
   * `page.route` é por página e não é persistido no storageState — e confirmar
   * o header autenticado.
   *
   * `preparar` configura estados extras. Roda depois dos mocks de sessão (a
   * última rota registrada vence, então pode sobrescrevê-los) e antes da
   * navegação (as chamadas de boot acontecem uma única vez).
   */
  async abrirAutenticada(preparar: (dados: DadosCadastro) => Promise<void>): Promise<DadosCadastro> {
    const dados = DADOS_SESSAO_MOCKADA;
    await bloquearRuidoDeTerceiros(this.page);
    await this.reconhecer(dados);
    await preparar(dados);

    await new HomePage(this.page).abrirComSessaoAtiva();
    return dados;
  }
}
