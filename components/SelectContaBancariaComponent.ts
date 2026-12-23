import { expect, type Locator, type Page } from '@playwright/test';
import { tentarAte } from '../support/relatorio.js';
import { BaseComponent } from './BaseComponent.js';
import type { ModalComponent } from './ModalComponent.js';

/** Select (Radix) de conta bancária do modal de saque. As opções abrem num portal fora do modal. */
export class SelectContaBancariaComponent extends BaseComponent {
  readonly opcaoNovaConta: Locator;

  constructor(page: Page, modal: ModalComponent) {
    /**
     * CSS attribute selector, não `getByRole('combobox')`: uma vez que o Radix
     * Select abre (`aria-expanded="true"`), o Chrome deixa de expor esse botão
     * com a role acessível "combobox" (o atributo continua lá, só a role
     * computada muda) — `getByRole` some do locator nesse momento e trava
     * qualquer clique/assert seguinte. O seletor por atributo funciona igual
     * fechado ou aberto.
     */
    super(page, modal.visivel(modal.raiz.locator('[role="combobox"]')));
    this.opcaoNovaConta = page.getByRole('option', { name: /adicionar nova conta/i });
  }

  /**
   * Abre o dropdown de conta bancária e confirma pelo `aria-expanded` que ele de
   * fato abriu — se o clique não chegar a abrir o Radix Select, as chamadas
   * seguintes ficariam esperando opções que nunca vão aparecer.
   *
   * Clique direto em vez de `clicar()`: especificamente para este trigger, o
   * `toBeVisible()` às vezes não resolve mesmo com o elemento genuinamente
   * visível (confirmado via `isVisible()` no mesmo instante).
   */
  async abrir(): Promise<void> {
    await tentarAte('Abrir dropdown de conta bancária', async () => {
      await this.raiz.click({ force: true, timeout: 10000 });
      await expect(this.raiz).toHaveAttribute('aria-expanded', 'true', { timeout: 5000 });
    });
  }

  async escolherNovaConta(): Promise<void> {
    await this.abrir();
    await this.clicar(this.opcaoNovaConta);
  }

  /**
   * Seleciona a primeira conta já cadastrada — excluindo explicitamente a opção
   * "+ Adicionar nova conta" em vez de confiar na ordem do DOM (observado
   * invertendo de forma intermitente, o que abriria um SEGUNDO dialog empilhado).
   *
   * A seleção é confirmada pelo atributo `data-placeholder` do trigger (padrão
   * shadcn/ui: presente só enquanto nenhum valor foi escolhido) em vez do texto
   * da opção — a conta mockada renderiza o label vazio (limitação do ambiente),
   * então checar por texto sempre falharia.
   */
  async selecionarPrimeiraConta(): Promise<void> {
    const opcaoConta = this.page.getByRole('option').filter({ hasNotText: /adicionar nova conta/i }).first();

    await this.passoComTela('Selecionar primeira conta bancária cadastrada', () =>
      tentarAte(
        'Selecionar conta bancária',
        async () => {
          await this.abrir();
          await opcaoConta.click({ force: true, timeout: 10000 });
          // O portal do Radix Select às vezes fica no DOM e intercepta o próximo clique.
          const listaFechou = await opcaoConta.waitFor({ state: 'hidden', timeout: 5000 }).then(
            () => true,
            () => false
          );
          if (!listaFechou) await this.page.keyboard.press('Escape');
          await expect
            .poll(() => this.raiz.getAttribute('data-placeholder'), {
              message: 'trigger ainda sem conta selecionada',
              timeout: 3000,
            })
            .toBeNull();
        },
        { tentativas: 2 }
      )
    );
  }
}
