import type { Page } from '@playwright/test';
import { CadastroActions } from './CadastroActions.js';
import { DepositoActions } from './DepositoActions.js';
import { SaqueActions } from './SaqueActions.js';
import { SessaoActions } from './SessaoActions.js';

/**
 * App Actions: levam a aplicação direto ao estado que o teste precisa, sem
 * clicar na UI. Os specs recebem uma instância pela fixture `app` e usam os Page
 * Objects só para o comportamento em teste.
 */
export class AppActions {
  readonly cadastro: CadastroActions;
  readonly sessao: SessaoActions;
  readonly deposito: DepositoActions;
  readonly saque: SaqueActions;

  constructor(page: Page) {
    this.cadastro = new CadastroActions(page);
    this.sessao = new SessaoActions(page);
    this.deposito = new DepositoActions(page);
    this.saque = new SaqueActions(page);
  }
}
