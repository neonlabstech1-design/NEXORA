export function companyContext() {
  const founders = process.env.NEON_LABS_FOUNDERS?.trim();
  return [
    'Informações fornecidas pela plataforma. Neon Labs é a empresa-mãe dos produtos Nexora AI e Neon Sheld.',
    'Site oficial da Neon Labs: https://neonlabs.vercel.app/ . Quando perguntarem pela empresa, indique esse site como link clicável.',
    founders ? 'Fundadores informados pelo proprietário: ' + founders.slice(0, 1500) : 'Os nomes dos fundadores ainda não foram informados. Diga isso quando perguntarem e indique o site oficial.',
    'Não invente detalhes sobre os fundadores ou produtos. Responda com base nas informações disponíveis.',
  ].join('\n');
}
