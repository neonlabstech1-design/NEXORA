import { Card, LegalPage, legalMetadata } from '../../components/LegalPage';
export const metadata = legalMetadata('Política de Cookies');
export default function CookiesPage() {
  return <LegalPage path="/cookies" title="Política de Cookies" intro="Cookies e armazenamento no seu navegador.">
    <Card title="Cookies da Nexora">
      <p>A versão atual não grava cookies próprios, de publicidade nem de análise. Versões anteriores gravavam o cookie <code>nexora-client</code>, que não é mais usado e pode ser apagado nas configurações do navegador.</p>
    </Card>
    <Card title="Armazenamento local">
      <ul><li>Conversas, espaços, preferências, memórias e documentos do Canvas.</li><li>Marcas de sincronização e de exclusão.</li><li>Sessão de login do Firebase (IndexedDB).</li></ul><p>São necessários para o funcionamento. Apagar os dados do site remove o que está só neste aparelho.</p>
    </Card>
    <Card title="Terceiros">
      <p>A janela de login do Google e a foto de perfil vêm de serviços do Google, que podem usar os próprios cookies.</p>
    </Card>
  </LegalPage>;
}
