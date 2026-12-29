import { Card, LegalPage, legalMetadata } from '../../components/LegalPage';
import { legal, show } from '../../lib/legal';
export const metadata = legalMetadata('Contato');
export default function ContactPage() {
  return <LegalPage path="/contact" title="Contato" intro="Privacidade e segurança.">
    <Card title="Privacidade">
      <p>{legal.privacyEmail ? <a href={`mailto:${legal.privacyEmail}`}>{legal.privacyEmail}</a> : show(legal.privacyEmail)}</p>
    </Card>
    <Card title="Segurança">
      <p>{legal.securityEmail ? <a href={`mailto:${legal.securityEmail}`}>{legal.securityEmail}</a> : show(legal.securityEmail)}</p>
    </Card>
    <Card title="Encarregado e empresa">
      <p>Encarregado: {show(legal.dpo)}.</p><p>{legal.company} · {show(legal.address)}</p><p>Site: <a href="https://neonlabs.vercel.app/">neonlabs.vercel.app</a></p>
    </Card>
  </LegalPage>;
}
