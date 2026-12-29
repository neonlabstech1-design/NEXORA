/** Dados institucionais. Nada é inventado: sem a variável, a página mostra "a confirmar" e fica como minuta. */
export const legal = {
  updated: '29/12/2026',
  company: 'Neon Labs Tecnologia do Brasil',
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || '',
  cnpj: process.env.NEXT_PUBLIC_LEGAL_CNPJ || '',
  address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS || '',
  privacyEmail: process.env.NEXT_PUBLIC_PRIVACY_EMAIL || '',
  securityEmail: process.env.NEXT_PUBLIC_SECURITY_EMAIL || '',
  dpo: process.env.NEXT_PUBLIC_DPO_NAME || '',
  reviewed: process.env.NEXT_PUBLIC_LEGAL_REVIEWED === '1',
};
export const draft = !legal.reviewed || !legal.legalName || !legal.cnpj || !legal.privacyEmail;
export const show = (value: string) => value || 'a confirmar pela Neon Labs';
