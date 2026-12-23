import type { Locator, Page } from '@playwright/test';
import { GateVerificacaoComponent } from '../components/GateVerificacaoComponent.js';
import { HeaderComponent } from '../components/HeaderComponent.js';
import { Interacao } from '../components/Interacao.js';
import { ModalComponent } from '../components/ModalComponent.js';
import { OverlaysIniciaisComponent } from '../components/OverlaysIniciaisComponent.js';
import { bloquearRuidoDeTerceiros } from '../helpers/mocks/blockRuidoTerceiros.js';
import { passo, registrarAviso } from '../support/relatorio.js';

/** Compõe os componentes presentes em qualquer tela; cada página acrescenta os seus. */
export abstract class BasePage extends Interacao {
  readonly header: HeaderComponent;
  readonly modal: ModalComponent;
  readonly overlaysIniciais: OverlaysIniciaisComponent;
  readonly gateVerificacao: GateVerificacaoComponent;
  /** Atalho para `modal.raiz`, usado nas asserções dos specs. */
  readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    this.modal = new ModalComponent(page);
    this.overlaysIniciais = new OverlaysIniciaisComponent(page);
    this.gateVerificacao = new GateVerificacaoComponent(page);
    this.dialog = this.modal.raiz;
  }

  /**
   * Navega garantindo um ambiente limpo: cookies e storage são zerados antes de
   * qualquer script da página rodar, para que nenhum estado de execuções
   * anteriores (consentimento de idade/cookies, sessão...) vaze entre testes.
   * `caminho` é relativo ao `baseURL` do playwright.config.ts.
   */
  async acessar(caminho = '/'): Promise<void> {
    await passo(`Acessar ${caminho} com ambiente limpo`, async () => {
      await this.page.context().clearCookies();
      /*
       * O script roda em toda navegação (inclusive reload — necessário para
       * fecharGateDeVerificacaoSeAberto()). Por isso só zera o storage na
       * PRIMEIRA carga: um marcador em cookie (não afetado pelo clear de
       * storage) sinaliza que já limpamos — senão um reload depois do login
       * apagaria o token que acabamos de obter.
       */
      await this.page.addInitScript(() => {
        try {
          if (!document.cookie.includes('qaAmbienteLimpo=1')) {
            window.localStorage.clear();
            window.sessionStorage.clear();
            document.cookie = 'qaAmbienteLimpo=1; path=/';
          }
        } catch {
          // Storage pode não estar disponível antes da navegação em alguns browsers.
        }
      });
      await bloquearRuidoDeTerceiros(this.page);

      await this.page.goto(caminho);
      await this.overlaysIniciais.fecharSeAbertos();
    });
  }

  /**
   * Pre-prod mostra, logo após cadastro OU login, um modal de "Verificação da
   * conta" (onboarding sem botão de fechar) — reação do client-side, não depende
   * de dado do servidor. Um reload descarta esse estado efêmero sem derrubar a
   * sessão (ver o marcador de cookie em acessar()), mas volta a mostrar os
   * overlays de idade/cookies. Ver docs/MOCKS.md.
   */
  async fecharGateDeVerificacaoSeAberto(): Promise<void> {
    if (!(await this.gateVerificacao.apareceu())) return;

    await passo('Descartar gate de "Verificação da conta" via reload', async () => {
      registrarAviso('Gate de "Verificação da conta" apareceu e foi descartado com reload.');
      await this.page.reload();
      await this.overlaysIniciais.fecharSeAbertos();
    });
  }
}
