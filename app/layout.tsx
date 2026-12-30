import type { Metadata } from 'next';
import '@fontsource-variable/geist';
import './globals.css';
import './glass.css';
import './premium.css';
import './settings.css';
export const metadata: Metadata = {
  title: 'Nexora AI — Espaço de conversa',
  description: 'Seu espaço de conversa com a Nexora AI.',
  icons: { icon: '/nexora.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" suppressHydrationWarning><body>{children}</body></html>;
}
