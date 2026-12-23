import { test, type Page, type TestInfo } from '@playwright/test';
import { EVIDENCIAS } from '../config/ambiente.js';

/** Prefixo dos anexos de tela que o PdfEvidenciasReporter inclui no PDF. */
export const PREFIXO_TELA = 'tela: ';

interface Tela {
  titulo: string;
  body: Buffer;
}

/** As telas ficam em memória até o fim do teste: no modo `falhas`, só são anexadas se ele falhar. */
const telasPorTeste = new WeakMap<TestInfo, Tela[]>();

/** Fotografa a tela atual, com os campos de senha cobertos. Falha na captura não derruba o teste. */
export async function capturarTela(page: Page, titulo: string): Promise<void> {
  if (EVIDENCIAS === 'nenhuma' || page.isClosed()) return;
  const camposDeSenha = page
    .locator('input[type="password"]')
    .or(page.getByLabel(/senha/i))
    .or(page.getByPlaceholder(/senha/i));
  const body = await page
    .screenshot({ type: 'jpeg', quality: 70, timeout: 5000, mask: [camposDeSenha], maskColor: '#888' })
    .catch(() => null);
  if (!body) return;

  const info = test.info();
  telasPorTeste.set(info, [...(telasPorTeste.get(info) ?? []), { titulo, body }]);
}

/** Anexa ao resultado as telas coletadas, se o modo configurado pedir. */
export async function anexarTelas(testInfo: TestInfo): Promise<void> {
  const falhou = testInfo.status !== testInfo.expectedStatus;
  if (EVIDENCIAS === 'falhas' && !falhou) return;
  for (const { titulo, body } of telasPorTeste.get(testInfo) ?? []) {
    await testInfo.attach(`${PREFIXO_TELA}${titulo}`, { contentType: 'image/jpeg', body });
  }
}
