import { Card, LegalPage, legalMetadata } from '../../components/LegalPage';
import { legal, show } from '../../lib/legal';
export const metadata = legalMetadata('Direitos dos Titulares');
export default function DataRightsPage() {
  return <LegalPage path="/data-rights" title="Direitos dos Titulares" intro="O que a LGPD garante e como exercer.">
    <Card title="Direitos (art. 18)">
      <ul><li>Confirmação do tratamento e acesso aos dados.</li><li>Correção de dados incompletos ou desatualizados.</li><li>Anonimização, bloqueio ou eliminação do que for desnecessário ou irregular.</li><li>Portabilidade, conforme regulamentação.</li><li>Eliminação de dados tratados com consentimento, ressalvadas as hipóteses legais.</li><li>Informação sobre compartilhamento, sobre a possibilidade de não consentir e as consequências.</li><li>Revogação do consentimento e oposição a tratamento irregular.</li><li>Revisão de decisões tomadas apenas de forma automatizada (art. 20).</li></ul>
    </Card>
    <Card title="Como exercer">
      <p>Exportação, exclusão e memórias estão na <a href="/privacy-center">Central de privacidade</a>. Para os demais pedidos, use o canal: {show(legal.privacyEmail)}.</p>
    </Card>
    <Card title="Prazos e reclamação">
      <p>A confirmação ou o acesso em formato simplificado deve ser imediato; a declaração completa, em até 15 dias (art. 19). Você também pode reclamar à ANPD.</p>
    </Card>
  </LegalPage>;
}
