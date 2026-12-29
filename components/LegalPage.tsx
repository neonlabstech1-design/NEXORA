import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, Cookie, FileText, Lock, Mail, ShieldCheck, SlidersHorizontal, UserCheck } from 'lucide-react';
import { draft, legal } from '../lib/legal';
import '../app/legal.css';

const links = [
  ['/privacy', 'Privacidade', Lock], ['/security', 'Segurança', ShieldCheck], ['/terms', 'Termos', FileText], ['/cookies', 'Cookies', Cookie],
  ['/data-rights', 'Seus direitos', UserCheck], ['/contact', 'Contato', Mail], ['/privacy-center', 'Central de privacidade', SlidersHorizontal],
] as const;
export const legalMetadata = (title: string): Metadata => ({ title: title + ' — Nexora AI', robots: draft ? { index: false, follow: false } : undefined });

export function LegalPage({ path, title, intro, children }: { path: string; title: string; intro: string; children: React.ReactNode }) {
  return <div className="legal">
    <header><Link href="/" className="legal-back"><ArrowLeft size={16}/> Voltar à Nexora</Link><strong>NEXORA</strong></header>
    <nav aria-label="Segurança e privacidade">{links.map(([href, label, Icon]) => <Link key={href} href={href} aria-current={href === path ? 'page' : undefined}><Icon size={15}/>{label}</Link>)}</nav>
    <main>
      <h1>{title}</h1><p className="legal-intro">{intro}</p>
      {draft && <p className="legal-draft" role="status">Minuta em revisão. Há informações institucionais a confirmar e o texto ainda não passou por revisão jurídica.</p>}
      {children}
      <footer>{legal.company} · Atualizado em {legal.updated}</footer>
    </main>
  </div>;
}
export const Card = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="legal-card"><h2>{title}</h2>{children}</section>;
