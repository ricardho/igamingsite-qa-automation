import { expect, type Page } from '@playwright/test';
import { AppActions } from '../actions/AppActions.js';
import { gerarDadosCadastro, type DadosCadastro } from '../helpers/testData.js';
import { CadastroPage } from '../pages/CadastroPage.js';
import { LoginPage } from '../pages/LoginPage.js';
import { passo } from './relatorio.js';

/**
 * Jornadas pela UI que atravessam mais de uma página. Para só *estar* em um
 * estado, sem passar pela UI, use as App Actions (actions/).
 * Cada jornada prepara o estado de que precisa — quem chama não precisa saber
 * quais rotas o fluxo depende.
 */

/** Cadastra um usuário do zero: mocka validação de CPF e o POST de cadastro, navega e preenche. */
export async function cadastrarNovoUsuario(page: Page, dados: DadosCadastro = gerarDadosCadastro()): Promise<DadosCadastro> {
  return passo(`Cadastrar novo usuário (${dados.email})`, async () => {
    await new AppActions(page).cadastro.permitir(dados);

    const cadastroPage = new CadastroPage(page);
    await cadastroPage.acessar();
    await cadastroPage.abrirFormularioDeCadastro();
    await cadastroPage.cadastrar(dados);
    await expect(cadastroPage.dialog, 'modal de cadastro deveria fechar após o sucesso').toBeHidden({ timeout: 15000 });
    await cadastroPage.fecharGateDeVerificacaoSeAberto();

    return dados;
  });
}

/**
 * Cadastra um usuário novo e loga com ele, retornando só quando o header já
 * reflete a sessão (o fechamento do modal de login, sozinho, não garante isso).
 * Usado pelo setup do storageState e pelo spec de integração cadastro+login.
 */
export async function cadastrarEFazerLogin(page: Page, dados: DadosCadastro = gerarDadosCadastro()): Promise<DadosCadastro> {
  await new AppActions(page).sessao.reconhecer(dados);
  await cadastrarNovoUsuario(page, dados);

  return passo('Fazer login com o usuário recém-cadastrado', async () => {
    const loginPage = new LoginPage(page);
    await loginPage.abrirFormularioDeLogin();
    await loginPage.logar({ login: dados.email, senha: dados.senha });
    await loginPage.header.aguardarSessaoAutenticada(20000);
    return dados;
  });
}
