export const AUTO_MODEL = 'nexora/auto';

const roles: [string, RegExp, string[]][] = [
  ['Programação', /\b(código|codigo|programa|programação|programacao|typescript|javascript|python|debug|bug|função|funcao)\b/i, ['recursive/flint-v1.1', '~recursive/flint-latest', 'particle-ai/particle-1', 'prime-intellect/intellect-4']],
  ['Raciocínio', /\b(razão|raciocínio|raciocinio|matemática|matematica|calcule|prove|planeje|complexo)\b/i, ['z-ai/glm-5.3', 'nvidia/nemotron-3-ultra', 'prime-intellect/intellect-4']],
  ['Respostas rápidas', /\b(resuma|resumo|rápido|rapido|breve|curto)\b/i, ['nvidia/nemotron-3.5-lightning', 'liquid/lfm-3-1.7b']],
  ['Conversa e escrita', /./, ['google/gemma-4-26b-a4b-it', 'google/gemma-4-31b-it', 'openrouter/free']],
];
export function modelRole(id: string, vision: boolean) {
  if (id.includes('scaledown/toolcall')) return 'Chamadas de ferramentas';
  if (id.includes('lyria')) return 'Música';
  if (id.includes('glm-latest')) return 'Raciocínio';
  if (/nemotron.*(vl|omni)/i.test(id)) return 'Imagem e vídeo';
  if (vision) return 'Imagem';
  return roles.find(([, , names]) => names.some(n => id.includes(n)))?.[0] || 'Texto';
}
export function chooseModel(models: string[], vision: string[], prompt: string, visual: boolean, fallback: string) {
  const find = (names: string[], pool: string[]) => names.map(n => pool.find(m => m.includes(n))).find(Boolean);
  if (visual) return find(['nvidia/nemotron-3.5-super-vl', 'nvidia/nemotron-3-nano-omni'], vision) || vision[0];
  const role = roles.find(([, re]) => re.test(prompt));
  return (role && find(role[2], models)) || (models.includes(fallback) ? fallback : models[0]);
}
