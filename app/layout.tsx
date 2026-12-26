import type { Metadata } from 'next';
import './globals.css';
import './glass.css';
export const metadata: Metadata = {
  title: 'Nexora AI — Espaço de conversa',
  description: 'Seu espaço de conversa com a Nexora AI.',
  icons: { icon: '/nexora.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" suppressHydrationWarning><body>{children}</body></html>;
}
