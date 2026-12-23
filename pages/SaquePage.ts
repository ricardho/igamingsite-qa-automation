import type { Locator, Page } from '@playwright/test';
import { NovaContaModal, type DadosNovaConta } from '../components/NovaContaModal.js';
import { SelectContaBancariaComponent } from '../components/SelectContaBancariaComponent.js';
import { passo, tentarAte } from '../support/relatorio.js';
import { BasePage } from './BasePage.js';

export class SaquePage extends BasePage {
  readonly selectConta: SelectContaBancariaComponent;
  readonly novaConta: NovaContaModal;
  readonly campoValor: Locator;
  readonly botaoSubmeter: Locator;

  constructor(page: Page) {
    super(page);
    this.selectConta = new SelectContaBancariaComponent(page, this.modal);
    this.novaConta = new NovaContaModal(page);
    this.campoValor = this.visivel(this.dialog.getByPlaceholder('R$ 0,00'));
    this.botaoSubmeter = this.visivel(this.dialog.getByRole('button', { name: 'Verifique para sacar' }));
  }

  /**
   * Abre pelo dropdown do saldo/avatar do header. Sob carga, no WebKit, o clique
   * em "Sacar" às vezes cai enquanto o menu ainda está em transição e o dialog
   * nunca abre — então a sequência inteira (abrir dropdown -> Sacar -> dialog
   * visível) é refeita do zero, fechando o dropdown com Escape entre tentativas
   * para não deixá-lo num estado preso. Cada retentativa fica no relatório.
   */
  async abrir(): Promise<void> {
    await this.passoComTela('Abrir modal de saque', () =>
      tentarAte(
        'Abrir modal de saque',
        async () => {
          await this.clicar(this.header.botaoSaldo);
          await this.clicar(this.header.botaoSacar);
          await this.modal.aguardarAbrir(10000);
        },
        { tentativas: 2, antesDeRepetir: () => this.page.keyboard.press('Escape') }
      )
    );
  }

  /** Cadastra uma conta bancária a partir do modal de saque, já aberto. */
  async cadastrarNovaConta(dados: DadosNovaConta): Promise<void> {
    await passo('Abrir cadastro de nova conta bancária', async () => {
      await this.selectConta.escolherNovaConta();
      await this.novaConta.aguardarAbrir();
    });
    await this.novaConta.preencherDados(dados);
    await this.novaConta.submeter();
  }

  /**
   * O campo de valor usa máscara de centavos: os dígitos digitados são
   * interpretados da direita para a esquerda ("10000" vira "R$ 100,00"). Por isso
   * `pressSequentially` (eventos de teclado reais) em vez de `fill()`, que não
   * aciona a máscara e deixa o estado interno do formulário desatualizado.
   */
  async preencherValorEmReais(valorEmReais: number): Promise<void> {
    const centavos = Math.round(valorEmReais * 100).toString();
    await this.passoComTela(`Preencher valor de saque R$ ${valorEmReais}`, async () => {
      await this.clicar(this.campoValor);
      await this.campoValor.pressSequentially(centavos, { delay: 50 });
    });
  }

  async submeter(): Promise<void> {
    await passo('Solicitar saque', () => this.clicar(this.botaoSubmeter));
  }
}
