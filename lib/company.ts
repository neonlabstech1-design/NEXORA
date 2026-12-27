export function companyContext() {
  const founders = process.env.NEON_LABS_FOUNDERS?.trim();
  return [
    'A NeonLabs é a empresa-mãe dos produtos Nexora, NeonShield e SkyChat.',
    'Segundo o site oficial, Murillo Henrique é cofundador e CEO da NeonLabs. Ketlyn Gabriely é cofundadora da NeonLabs.',
    'Nexora é a experiência de inteligência artificial da NeonLabs. SkyChat é uma plataforma de comunicação digital.',
    'Site oficial da Neon Labs: https://neonlabs.vercel.app/ . Quando perguntarem pela empresa, indique esse site como link clicável.',
    founders ? 'Informações adicionais dos fundadores fornecidas pelo proprietário: ' + founders.slice(0, 1500) : '',
    'Não invente detalhes sobre os fundadores ou produtos. Responda com base nas informações disponíveis.',
  ].join('\n');
}
