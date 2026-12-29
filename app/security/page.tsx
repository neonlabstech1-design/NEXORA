import { Card, LegalPage, legalMetadata } from '../../components/LegalPage';
import { legal, show } from '../../lib/legal';
export const metadata = legalMetadata('Política de Segurança');
export default function SecurityPage() {
  return <LegalPage path="/security" title="Política de Segurança" intro="O que protege sua conta e onde estão os limites.">
    <Card title="Controles implementados">
      <ul><li>Login Google pelo Firebase Authentication.</li><li>Token de sessão validado no servidor nas rotas de chat, voz, transcrição e conta.</li><li>Regras do Firestore que limitam cada conta aos próprios dados.</li><li>Cotas por conta, limite de frequência, de pedidos simultâneos, de tamanho e teto global.</li><li>Chaves dos fornecedores mantidas no servidor.</li><li>Cabeçalhos de segurança, incluindo política de conteúdo.</li><li>Registro de acessos recusados e bloqueios de cota, sem o conteúdo das mensagens.</li></ul>
    </Card>
    <Card title="Arquivos">
      <p>Texto e imagens são preparados no navegador, com limite de tipo e tamanho. Os anexos seguem junto da conversa para o provedor de IA e, se você estiver conectado, para sua área no Firestore. Não há antivírus.</p>
    </Card>
    <Card title="Pagamentos">
      <p>A Nexora não processa pagamentos hoje e não coleta dados de cartão. Controles de pagamento serão descritos quando a cobrança existir.</p>
    </Card>
    <Card title="Limites">
      <p>Nenhum sistema é totalmente seguro. A Nexora não declara certificações e não oferece criptografia de ponta a ponta. Um token revogado pode continuar aceito até expirar. O monitoramento é por registros técnicos, sem alerta automático.</p>
    </Card>
    <Card title="Relatar uma falha">
      <p>Canal de segurança: {show(legal.securityEmail)}. Não acesse dados de outras pessoas ao investigar.</p>
    </Card>
  </LegalPage>;
}
