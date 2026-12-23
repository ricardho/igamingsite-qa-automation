import { expect, type Locator, type Page } from '@playwright/test';
import { passo } from '../support/relatorio.js';
import { Interacao } from './Interacao.js';

/** Verificação de idade e aviso de cookies: dois overlays independentes, sem raiz comum. */
export class OverlaysIniciaisComponent extends Interacao {
  readonly botaoMaiorDeIdade: Locator;
  readonly botaoAceitarCookies: Locator;

  constructor(page: Page) {
    super(page);
    this.botaoMaiorDeIdade = page.getByRole('button', { name: 'Sim', exact: true });
    this.botaoAceitarCookies = page.getByRole('button', { name: 'Sim, eu aceito', exact: true });
  }

  /**
   * Fecha os overlays iniciais (verificação de idade e aviso de cookies). Ambos
   * renderizam de forma assíncrona e com tempos diferentes entre browsers — no
   * WebKit a renderização é mais lenta e uma checagem imediata não pega o modal
   * a tempo, deixando-o aparecer depois e bloquear o próximo clique. Por isso
   * cada overlay tem sua própria janela de espera.
   */
  async fecharSeAbertos(): Promise<void> {
    await passo('Fechar overlays de idade e cookies', async () => {
      await this.fecharSeVisivel(this.botaoMaiorDeIdade, 12000);
      await this.fecharSeVisivel(this.botaoAceitarCookies, 8000);
    });
  }

  /** Se o elemento opcional aparecer, clica nele e confirma que sumiu. */
  private async fecharSeVisivel(locator: Locator, timeout: number): Promise<void> {
    if (!(await this.apareceEm(locator, timeout))) return;
    await this.clicar(locator);
    await expect(locator, 'overlay deveria fechar após o clique').toBeHidden({ timeout: 6000 });
  }
}
