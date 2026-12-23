import { expect, type Locator, type Page } from '@playwright/test';
import { capturarTela } from '../support/evidencias.js';
import { passo, registrarAviso } from '../support/relatorio.js';

/** Tempo do clique "normal" (com checagem de estabilidade) antes de cair no clique forçado. */
const TIMEOUT_CLIQUE_NORMAL = 5000;

/**
 * Overlay cobrindo o elemento: é exatamente o tipo de problema que um usuário
 * real também teria, então NUNCA é contornado com clique forçado.
 */
const ERRO_ELEMENTO_COBERTO = /intercepts pointer events/i;
/** Elemento visível e livre, mas que nunca para de se mover (animação contínua). */
const ERRO_ELEMENTO_INSTAVEL = /not stable/i;

/**
 * Política de interação da suíte (clicar, marcar, preencher, esperar overlays).
 * Base comum de Page Objects (`BasePage`) e Component Objects (`BaseComponent`),
 * para que a regra exista num lugar só.
 */
export abstract class Interacao {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Fotografa a tela atual para o PDF de evidência (ver reporters/PdfEvidenciasReporter.ts). */
  async evidenciar(titulo: string): Promise<void> {
    await capturarTela(this.page, titulo);
  }

  /** `passo()` que, ao terminar com sucesso, fotografa a tela com o nome do passo. */
  protected async passoComTela(nome: string, acao: () => Promise<void>): Promise<void> {
    await passo(nome, acao);
    await this.evidenciar(nome);
  }

  /**
   * Restringe o locator à instância VISÍVEL do elemento. Os modais renderizam
   * duas cópias dos campos (variante mobile e desktop, alternadas via CSS
   * responsivo, não por JS condicional) — sem esse filtro, um locator sem
   * `.first()` vira "strict mode violation" e um com `.first()` pega a ordem do
   * DOM, que no viewport mobile é a instância ESCONDIDA.
   */
  visivel(locator: Locator): Locator {
    return locator.and(this.page.locator(':visible'));
  }

  /**
   * Espera até `timeout` por um elemento OPCIONAL (overlay que pode ou não
   * aparecer). Retorna se ele apareceu — não é erro ele não aparecer.
   */
  protected async apareceEm(locator: Locator, timeout: number): Promise<boolean> {
    return locator.waitFor({ state: 'visible', timeout }).then(
      () => true,
      () => false
    );
  }

  /**
   * Confirma que o elemento está de fato visível (não só presente no DOM) e o
   * traz para o centro da tela.
   *
   * Nem `toBeInViewport()` nem `scrollIntoViewIfNeeded()` funcionam aqui — os
   * dois esperam o elemento "parar de se mexer", e a página tem banners
   * animados que nunca deixam isso convergir no WebKit. Rolamos via
   * `Element.scrollIntoView()` direto no DOM com `behavior: 'instant'` (o
   * container pode ter scroll suave via CSS). A rolagem é best-effort: se o
   * elemento for desanexado no meio, a próxima ação já reporta o erro real.
   */
  protected async garantirVisivel(locator: Locator, timeout = 10000): Promise<void> {
    await expect(locator, 'elemento deveria estar visível antes da interação').toBeVisible({ timeout });
    await locator
      .evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
      .catch(() => undefined);
    await this.esperarTransicaoDeEntrada(locator);
  }

  /**
   * Espera dinâmica pela transição de entrada de dialogs, dropdowns e selects
   * (primitivos Radix usam `data-state`) em vez de um sleep fixo: resolve assim
   * que as animações do container animado mais próximo terminam. O teto de
   * 400ms evita esperar para sempre por widgets que animam continuamente.
   */
  protected async esperarTransicaoDeEntrada(locator: Locator): Promise<void> {
    await Promise.race([
      locator
        .evaluate((el) => {
          const alvo = el.closest('[data-state]') ?? el;
          return Promise.all(alvo.getAnimations({ subtree: true }).map((animacao) => animacao.finished));
        })
        .catch(() => undefined),
      this.page.waitForTimeout(400),
    ]);
  }

  /**
   * Clique com todas as checagens do Playwright (visível, estável, recebe
   * eventos, habilitado). Só se o ÚNICO impedimento for o elemento nunca
   * estabilizar (animação contínua no WebKit), cai para o clique forçado — e
   * isso fica registrado como aviso no relatório. Elemento coberto por
   * overlay continua sendo falha: um usuário real também não conseguiria clicar.
   */
  async clicar(locator: Locator, timeout?: number): Promise<void> {
    await this.garantirVisivel(locator, timeout);
    try {
      await locator.click({ timeout: TIMEOUT_CLIQUE_NORMAL });
      return;
    } catch (erro) {
      const mensagem = String(erro);
      if (ERRO_ELEMENTO_COBERTO.test(mensagem) || !ERRO_ELEMENTO_INSTAVEL.test(mensagem)) throw erro;
      registrarAviso(`Clique forçado em ${locator}: elemento visível, mas não estabilizou.`);
    }
    await this.clicarForcado(locator);
  }

  /**
   * Com `force: true` o Playwright pula a actionability e não tem retry
   * próprio. Se a transição de entrada (ex.: Radix) ainda estiver deslocando o
   * elemento via `transform`, o clique cai "outside of the viewport" — só esse
   * erro específico é repetido, dando à transição mais uma chance de terminar.
   */
  private async clicarForcado(locator: Locator): Promise<void> {
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      try {
        await locator.click({ force: true });
        return;
      } catch (erro) {
        if (tentativa === 3 || !/outside of the viewport/i.test(String(erro))) throw erro;
        await this.esperarTransicaoDeEntrada(locator);
      }
    }
  }

  /** Mesma política de clicar(), para checkboxes. */
  async marcar(locator: Locator, timeout?: number): Promise<void> {
    await this.garantirVisivel(locator, timeout);
    try {
      await locator.check({ timeout: TIMEOUT_CLIQUE_NORMAL });
    } catch (erro) {
      const mensagem = String(erro);
      if (ERRO_ELEMENTO_COBERTO.test(mensagem) || !ERRO_ELEMENTO_INSTAVEL.test(mensagem)) throw erro;
      registrarAviso(`Check forçado em ${locator}: elemento visível, mas não estabilizou.`);
      await locator.check({ force: true });
    }
  }

  /**
   * Preenchimento com a mesma rolagem/espera dos cliques — em viewports
   * pequenos os campos dos modais ficam mais sujeitos a estar fora da área
   * visível. Sem `force`: o `fill()` não exige estabilidade, então não sofre
   * do problema de animação que motiva o fallback dos cliques.
   */
  async preencher(locator: Locator, valor: string, timeout?: number): Promise<void> {
    await this.garantirVisivel(locator, timeout);
    await locator.fill(valor);
  }}
