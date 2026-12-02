/** O servidor responde sem acentos; aqui so a apresentacao e corrigida. */
const WORDS: Record<string, string> = {
  nao: "não",
  valida: "válida",
  validas: "válidas",
  invalido: "inválido",
  invalidas: "inválidas",
  obrigatoria: "obrigatória",
  operacao: "operação",
  possivel: "possível",
  exportacao: "exportação",
  concluida: "concluída",
  conexao: "conexão",
};

export function accentMessage(message: string) {
  return message.replace(/\p{L}+/gu, (word) => {
    const fixed = WORDS[word.toLowerCase()];
    if (!fixed) return word;
    return word[0] === word[0].toUpperCase() ? fixed[0].toUpperCase() + fixed.slice(1) : fixed;
  });
}
