import { quotes } from './quotes';

// Sinais de sofrimento sério: nesses casos nunca entra frase motivacional.
const serious = /suic[ií]d|me matar|me mato|quero morrer|vontade de morrer|queria (morrer|sumir|desaparecer)|tirar (a )?minha (própria )?vida|não (quero|aguento) mais viver|acabar com (tudo|a minha vida)|me cortar|me corto|automutila|me machucar|não aguento mais|sem sa[ií]da|abus(o|ou|ada|ado)|estupr|me bate|apanh(o|ei|ando)|faleceu|morreu|luto\b|kill myself|want to die|self.?harm/i;

export function wellbeingInstruction(userTexts: string[]) {
  if (userTexts.slice(-6).some(text => serious.test(text))) return [
    'A conversa tem sinais de sofrimento sério. Responda com calma, acolhimento e frases simples. Não use frases de famosos, slogans nem humor.',
    'Se houver qualquer risco à vida ou à segurança, pergunte diretamente se a pessoa está segura, incentive-a a chamar alguém de confiança e informe o CVV (ligue 188, gratuito, 24 horas) e, em emergência, o SAMU (192).',
  ].join(' ');
  return [
    'Quando a pessoa estiver desabafando sobre um problema do dia a dia, primeiro acolha e responda ao que ela contou.',
    'Depois termine com UMA das frases abaixo, a que combinar melhor, em citação Markdown no formato: > “frase” — Autor (fonte; tradução).',
    'Copie exatamente; nunca invente nem altere frases. Não use frase fora de um desabafo.',
    'Se houver sinal de risco à vida, autoagressão, violência, abuso ou luto, não use frase: acolha e informe o CVV (188) e, em emergência, o SAMU (192).',
    ...quotes.map(q => '- “' + q.text + '” — ' + q.author + ' (' + q.source + ')'),
  ].join('\n');
}
