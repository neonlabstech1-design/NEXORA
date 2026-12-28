/** Texto de resposta -> texto para ser falado. */
export function speakable(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, ' O código está na tela. ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'o link na tela')
    .replace(/^\s*\|.*$/gm, ' ')
    .replace(/[*_`#>~]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ').trim();
}

/** Quanto do texto já forma frases completas (para falar enquanto a resposta chega). */
export function sentenceEnd(text: string) {
  if ((text.match(/```/g)?.length || 0) % 2) return 0;
  let end = 0;
  for (const match of text.matchAll(/[.!?…:](?=\s)|\n/g)) end = match.index + 1;
  return end;
}

const words = (s: string) => s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) || [];

/** O microfone ouviu a própria voz da Nexora? */
export function isEcho(heard: string, spoken: string) {
  const said = words(heard), own = new Set(words(spoken));
  if (!said.length) return true;
  return said.filter(w => own.has(w)).length / said.length >= .6;
}

/** Pedido para ficar em silêncio, sem nova pergunta. */
export function isStopCommand(heard: string) {
  return /^(nexora |nexo )?(para|pare|chega|silencio|calado|calada|quieto|quieta|espera|pera|cala a boca|cala boca|fica quieto|fica quieta|stop)( ai| um pouco| nexora| nexo)*$/.test(words(heard).join(' '));
}
