import { LegalPage, legalMetadata } from '../../components/LegalPage';
import { PrivacyCenter } from '../../components/PrivacyCenter';
export const metadata = legalMetadata('Central de Privacidade');
export default function PrivacyCenterPage() {
  return <LegalPage path="/privacy-center" title="Central de Privacidade" intro="Veja e controle seus dados.">
    <PrivacyCenter/>
  </LegalPage>;
}
