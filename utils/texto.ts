/** Escapa caracteres especiais para montar uma RegExp literal a partir de texto livre. */
export function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Mascara segredos em mensagens de erro do Playwright, que citam o texto digitado e os headers enviados. */
export function mascararErro(mensagem: string): string {
  return mensagem
    .replace(/(Bearer\s+)\S+/gi, '$1***')
    .replace(/((?:fill|type|pressSequentially)\(")(?:[^"\\]|\\.)*/g, '$1***');
}

/** Converte um texto livre em nome de arquivo seguro (sem acentos, espaços ou símbolos). */
export function paraNomeDeArquivo(texto: string, limite = 70): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .slice(0, limite)
    .replace(/^-|-$/g, '')
    .toLowerCase();
}
