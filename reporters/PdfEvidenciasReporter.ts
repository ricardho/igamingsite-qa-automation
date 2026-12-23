import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import type { FullConfig, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { EVIDENCIAS } from '../config/ambiente.js';
import { PREFIXO_TELA } from '../support/evidencias.js';
import { mascararErro, paraNomeDeArquivo } from '../utils/texto.js';

const PDFS_EM_PARALELO = 3;
const LIMITE_DE_TEXTO = 4000;

const STATUS = {
  expected: { rotulo: 'Passou', arquivo: 'passou', cor: '#1a7f37' },
  unexpected: { rotulo: 'Falhou', arquivo: 'falhou', cor: '#cf222e' },
  flaky: { rotulo: 'Instável (passou após repetir)', arquivo: 'instavel', cor: '#9a6700' },
};

const escapar = (texto: string) =>
  texto.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const limitar = (texto: string) =>
  texto.length > LIMITE_DE_TEXTO ? `${texto.slice(0, LIMITE_DE_TEXTO)}\n... (truncado)` : texto;

const bloco = (texto: string) => `<pre>${escapar(limitar(texto))}</pre>`;

const segundos = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

type Anexo = TestResult['attachments'][number];

const ehTela = (anexo: Anexo) => anexo.name.startsWith(PREFIXO_TELA);
/** Anexos de BaseApiService: "GET /caminho", já com os campos sensíveis mascarados. */
const ehChamadaApi = (anexo: Anexo) => /^(GET|POST) \//.test(anexo.name) && anexo.contentType === 'application/json';
const ehEvidencia = (anexo: Anexo) => ehTela(anexo) || ehChamadaApi(anexo);

function renderizarEvidencia(anexo: Anexo, indice: number): string {
  const conteudo = anexo.body ?? readFileSync(anexo.path!);
  const [classe, titulo, corpo] = ehTela(anexo)
    ? ['tela', anexo.name.slice(PREFIXO_TELA.length), `<img src="data:image/jpeg;base64,${conteudo.toString('base64')}">`]
    : ['', anexo.name, bloco(conteudo.toString('utf-8'))];
  return `<section class="${classe}"><h3>${indice + 1}. ${escapar(titulo)}</h3>${corpo}</section>`;
}

function renderizarTentativa(resultado: TestResult, total: number): string {
  const semCores = (texto: string) => texto.replace(/\u001b\[[0-9;]*m/g, '');
  const erros = resultado.errors.map((e) => bloco(mascararErro(semCores(e.message ?? e.value ?? 'Erro sem mensagem'))));

  const avisos = resultado.annotations.filter((a) => a.type === 'aviso').map((a) => `<li>${escapar(a.description ?? '')}</li>`);
  const evidencias = resultado.attachments.filter(ehEvidencia).map(renderizarEvidencia);

  return `
    ${total > 1 ? `<h2>Tentativa ${resultado.retry + 1} de ${total} (${resultado.status === 'passed' ? 'passou' : 'falhou'})</h2>` : ''}
    ${erros.length ? `<h3>Erro</h3>${erros.join('')}` : ''}
    ${avisos.length ? `<h3>Avisos</h3><ul>${avisos.join('')}</ul>` : ''}
    ${evidencias.join('') || '<p>Nenhuma evidência coletada nesta tentativa.</p>'}`;
}

function renderizarTeste(teste: TestCase): string {
  const status = STATUS[teste.outcome() as keyof typeof STATUS];
  const [, projeto, arquivo, ...titulos] = teste.titlePath();
  const linhas = {
    Funcionalidade: titulos.slice(0, -1).join(' › ') || '—',
    'Browser/dispositivo': projeto,
    Arquivo: `${arquivo}:${teste.location.line}`,
    Início: teste.results[0].startTime.toLocaleString('pt-BR'),
    Duração: segundos(teste.results.reduce((soma, r) => soma + r.duration, 0)),
    Tentativas: String(teste.results.length),
  };
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
    body { font: 12px/1.5 'Segoe UI', Arial, sans-serif; color: #1f2328; margin: 0; }
    h1 { font-size: 19px; margin: 0 0 8px; } h2 { font-size: 15px; margin: 22px 0 6px; border-bottom: 1px solid #d1d9e0; }
    h3 { font-size: 13px; margin: 16px 0 6px; break-after: avoid; } h4 { margin: 8px 0 4px; break-after: avoid; }
    .status { display: inline-block; color: #fff; background: ${status.cor}; border-radius: 4px; padding: 2px 10px; font-weight: 600; }
    table { border-collapse: collapse; width: 100%; margin-top: 12px; }
    th, td { border: 1px solid #d1d9e0; padding: 4px 8px; text-align: left; } th { width: 150px; background: #f6f8fa; }
    pre { background: #f6f8fa; border: 1px solid #d1d9e0; padding: 8px; margin: 0; font: 10px/1.45 Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
    p { overflow-wrap: anywhere; } .tela { break-inside: avoid; }
    img { display: block; box-sizing: border-box; max-width: 100%; max-height: 160mm; border: 1px solid #d1d9e0; }
  </style>
  <h1>${escapar(teste.title)}</h1><span class="status">${status.rotulo}</span>
  <table>${Object.entries(linhas)
    .map(([nome, valor]) => `<tr><th>${nome}</th><td>${escapar(valor)}</td></tr>`)
    .join('')}</table>
  ${teste.results.map((r) => renderizarTentativa(r, teste.results.length)).join('')}</html>`;
}

/**
 * Gera um PDF por teste ao fim da execução, em `evidencias/<data-hora>/<project>/`.
 * Usa sempre o Chromium (único browser que exporta PDF), qualquer que seja o
 * browser testado. Problemas aqui geram aviso, sem mudar o resultado dos testes.
 */
export default class PdfEvidenciasReporter implements Reporter {
  private suite?: Suite;
  private raiz = process.cwd();

  /** Mantém a saída padrão do Playwright no terminal. */
  printsToStdio(): boolean {
    return false;
  }

  onBegin(config: FullConfig, suite: Suite): void {
    this.suite = suite;
    if (config.configFile) this.raiz = path.dirname(config.configFile);
  }

  async onEnd(): Promise<void> {
    if (EVIDENCIAS === 'nenhuma') return;
    const testes = (this.suite?.allTests() ?? []).filter((teste) => {
      if (teste.results.length === 0 || teste.outcome() === 'skipped') return false;
      if (teste.outcome() !== 'expected') return true;
      // Testes sem tela nem chamada de API (unitários) não têm o que evidenciar quando passam.
      return EVIDENCIAS === 'todas' && teste.results.some((r) => r.attachments.some(ehEvidencia));
    });
    if (testes.length === 0) return;

    const agora = new Date();
    const local = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000);
    const pasta = path.join(this.raiz, 'evidencias', local.toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-'));

    let browser: Browser;
    try {
      browser = await chromium.launch();
    } catch (erro) {
      console.warn(`\nPDFs de evidência não gerados: o Chromium não abriu (npx playwright install chromium).\n${erro}`);
      return;
    }

    let gerados = 0;
    const fila = [...testes];
    const trabalhar = async () => {
      for (let teste = fila.shift(); teste; teste = fila.shift()) {
        try {
          await this.gerarPdf(browser, teste, pasta);
          gerados++;
        } catch (erro) {
          console.warn(`\nPDF de evidência não gerado para "${teste.title}": ${erro}`);
        }
      }
    };
    await Promise.all(Array.from({ length: PDFS_EM_PARALELO }, trabalhar));
    await browser.close();
    console.log(`\n${gerados} PDF(s) de evidência em ${pasta}`);
  }

  private async gerarPdf(browser: Browser, teste: TestCase, pasta: string): Promise<void> {
    const [, projeto, arquivo] = teste.titlePath();
    const destino = path.join(pasta, paraNomeDeArquivo(projeto));
    mkdirSync(destino, { recursive: true });

    const spec = paraNomeDeArquivo(path.basename(arquivo).replace(/\.(spec|setup)\.ts$/, ''));
    const status = STATUS[teste.outcome() as keyof typeof STATUS].arquivo;
    // O id evita colisão entre títulos iguais após o corte (ex.: cenários gerados em laço).
    const nome = `${status}-${spec}-${paraNomeDeArquivo(teste.title)}-${teste.id.slice(-6)}.pdf`;

    const page = await browser.newPage();
    try {
      await page.setContent(renderizarTeste(teste));
      await page.pdf({
        path: path.join(destino, nome),
        format: 'A4',
        printBackground: true,
        margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' },
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate:
          '<div style="font-size:8px;width:100%;text-align:center;color:#59636e">Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>',
      });
    } finally {
      await page.close();
    }
  }
}
