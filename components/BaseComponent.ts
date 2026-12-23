import type { Locator, Page } from '@playwright/test';
import { Interacao } from './Interacao.js';

/**
 * Component Object: um pedaço de UI delimitado por um elemento `raiz`.
 * Componentes não conhecem páginas nem mocks — quem os combina em jornadas são
 * os Page Objects.
 */
export abstract class BaseComponent extends Interacao {
  readonly raiz: Locator;

  constructor(page: Page, raiz: Locator) {
    super(page);
    this.raiz = raiz;
  }
}
