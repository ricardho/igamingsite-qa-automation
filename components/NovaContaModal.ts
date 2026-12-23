import type { Page } from '@playwright/test';
import { passo } from '../support/relatorio.js';
import { escaparRegex } from '../utils/texto.js';
import { ModalComponent } from './ModalComponent.js';

export type TipoConta = 'Conta corrente' | 'Conta poupança';

export interface DadosNovaConta {
  banco: string;
  agencia: string;
  numeroConta: string;
  tipoConta: TipoConta;
}

/** Modal "Nova conta": abre empilhado sobre o de "Concluir Saque" — são dois dialogs distintos. */
export class NovaContaModal extends ModalComponent {
  constructor(page: Page) {
    // Identificado pelo próprio conteúdo, e não pela posição no DOM (`.last()`).
    super(page, page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Adicionar conta' }) }));
  }

  /**
   * Preenche o formulário de "Nova conta". O campo de banco é uma busca (não um
   * select nativo) — o nome oficial na FEBRABAN muitas vezes difere do nome
   * popular (ex.: Nubank é registrado como "NU PAGAMENTOS S.A.", código 260).
   */
  async preencherDados({ banco, agencia, numeroConta, tipoConta }: DadosNovaConta): Promise<void> {
    await this.passoComTela(`Preencher nova conta (${banco})`, async () => {
      await this.raiz.getByPlaceholder('Digite para buscar...').fill(banco);
      await this.clicar(this.raiz.getByText(new RegExp(escaparRegex(banco), 'i')).first());

      // Sem label/placeholder acessível no front: seletores por atributo, escopados ao modal.
      await this.raiz.locator('input[inputmode="numeric"]').fill(agencia);
      await this.raiz.getByPlaceholder('Ex: 1234567 ou 1234567-X').fill(numeroConta);

      await this.clicar(this.raiz.locator('input[readonly]'));
      await this.clicar(this.raiz.getByText(tipoConta, { exact: true }));
    });
  }

  async submeter(): Promise<void> {
    await passo('Confirmar nova conta', () =>
      this.clicar(this.raiz.getByRole('button', { name: 'Adicionar conta' }))
    );
  }
}
