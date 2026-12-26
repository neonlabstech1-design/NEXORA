import type { Preferences } from './types';
export const profiles: Record<string, string> = {
  Equilibrado: 'Responda de forma equilibrada e clara.',
  Criativo: 'Explore ideias originais e alternativas criativas.',
  Objetivo: 'Seja direto e conciso.',
  Professor: 'Ensine com clareza, explicando conceitos.',
  Analítico: 'Organize a análise e explicite premissas.',
  Conversacional: 'Use um tom natural e acolhedor.',
  Personalizado: '',
};
export function responseInstructions(p: Preferences) {
  return [
    profiles[p.profile || 'Equilibrado'] || '',
    p.formal ? 'Use linguagem formal.' : '',
    p.examples ? 'Inclua exemplos quando úteis.' : '',
    p.steps ? 'Explique passo a passo quando adequado.' : '',
    p.language === 'en' ? 'Prefer English.' : 'Prefira português brasileiro.',
    p.memoryEnabled ? (p.memories || []).map(m => 'Preferência salva pelo usuário: ' + m).join('\n') : '',
    p.instructions || '',
  ].filter(Boolean).join('\n');
}
