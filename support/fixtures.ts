import { test as base, expect } from '@playwright/test';
import { AppActions } from '../actions/AppActions.js';
import { ARQUIVOS_SESSAO } from '../config/ambiente.js';
import type { DadosCadastro } from '../helpers/testData.js';
import { CadastroPage } from '../pages/CadastroPage.js';
import { DepositoPage } from '../pages/DepositoPage.js';
import { HomePage } from '../pages/HomePage.js';
import { LoginPage } from '../pages/LoginPage.js';
import { SaquePage } from '../pages/SaquePage.js';
import { BackofficeApiService } from '../services/BackofficeApiService.js';
import { PlayerApiService } from '../services/PlayerApiService.js';
import { anexarTelas, capturarTela } from './evidencias.js';

interface OpcoesProjeto {
  /** Onde o project de setup grava o storageState (desktop ou mobile — ver playwright.config.ts). */
  arquivoSessao: string;
}

interface FixturesSuite {
  /** Coleta das telas do PDF de evidência. Automática: vale para todo teste. */
  evidencias: void;

  /** App Actions: preparam o estado da aplicação sem passar pela UI. */
  app: AppActions;

  // Page Objects, instanciados sob demanda sobre o `page` do teste.
  homePage: HomePage;
  cadastroPage: CadastroPage;
  loginPage: LoginPage;
  depositoPage: DepositoPage;
  saquePage: SaquePage;

  /**
   * Sessões autenticadas prontas (home aberta, header confirmado). Variam só nos
   * mocks extras — o teste pede a que precisa e recebe os dados do usuário:
   *  - `sessao`: sessão + configuração de pagamentos.
   *  - `sessaoComPix`: + geração de PIX mockada (gateway desabilitado em pre-prod).
   *  - `sessaoComContaBancaria`: + uma conta bancária já cadastrada (saque).
   */
  sessao: DadosCadastro;
  sessaoComPix: DadosCadastro;
  sessaoComContaBancaria: DadosCadastro;

  // Service Objects de API.
  playerApi: PlayerApiService;
  backofficeApi: BackofficeApiService;
}

/**
 * Fixtures customizadas via `test.extend()` — abordagem oficial do Playwright
 * para ações repetitivas entre specs, em vez de objetos globais. Um único
 * arquivo serve desktop e mobile: o que muda entre eles (device e storageState)
 * vem da configuração de cada project.
 */
export const test = base.extend<FixturesSuite & OpcoesProjeto>({
  arquivoSessao: [ARQUIVOS_SESSAO.desktop, { option: true }],

  // Auto fixture sem dependências: finaliza por último, depois da tela final de `page`.
  evidencias: [
    async ({}, use, testInfo) => {
      await use();
      await anexarTelas(testInfo);
    },
    { auto: true },
  ],
  page: async ({ page }, use) => {
    await use(page);
    await capturarTela(page, 'Estado final');
  },

  app: async ({ page }, use) => use(new AppActions(page)),

  homePage: async ({ page }, use) => use(new HomePage(page)),
  cadastroPage: async ({ page }, use) => use(new CadastroPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  depositoPage: async ({ page }, use) => use(new DepositoPage(page)),
  saquePage: async ({ page }, use) => use(new SaquePage(page)),

  sessao: async ({ app }, use) => use(await app.sessao.abrirAutenticada(() => app.deposito.configurarPagamentos())),
  sessaoComPix: async ({ app }, use) =>
    use(
      await app.sessao.abrirAutenticada(async (dados) => {
        await app.deposito.configurarPagamentos();
        await app.deposito.habilitarPix(dados.nome);
      })
    ),
  sessaoComContaBancaria: async ({ app }, use) =>
    use(await app.sessao.abrirAutenticada(() => app.saque.terContaBancaria())),

  playerApi: async ({ request }, use) => use(new PlayerApiService(request)),
  backofficeApi: async ({ request }, use) => use(new BackofficeApiService(request)),
});

export { expect };
