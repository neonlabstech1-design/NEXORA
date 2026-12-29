import { Card, LegalPage, legalMetadata } from '../../components/LegalPage';
import { legal, show } from '../../lib/legal';
export const metadata = legalMetadata('Política de Privacidade');
export default function PrivacyPage() {
  return <LegalPage path="/privacy" title="Política de Privacidade" intro="Quais dados a Nexora trata, para quê, com quem são compartilhados e como você controla.">
    <Card title="Quem é o controlador">
      <p>{legal.company}. Razão social: {show(legal.legalName)}. CNPJ: {show(legal.cnpj)}. Endereço: {show(legal.address)}. Encarregado ou canal responsável: {show(legal.dpo)}.</p>
    </Card>
    <Card title="Dados tratados">
      <ul><li>Conta Google, quando você entra: identificador, nome, e-mail e foto.</li><li>Conteúdo que você envia: mensagens, arquivos de texto ou código, imagens e quadros de vídeo.</li><li>Voz: áudio gravado para transcrição e texto enviado para leitura.</li><li>Preferências, memórias que você escreve, instruções pessoais, espaços de trabalho e avaliações de respostas.</li><li>Uso e segurança: contadores de cota, totais de consumo e registros técnicos com identificador pseudonimizado.</li><li>Dados técnicos tratados pela hospedagem, como endereço IP e informações do navegador.</li></ul>
    </Card>
    <Card title="Finalidades e bases legais">
      <ul><li>Prestar o serviço que você pediu (conta, conversas, voz e sincronização): execução de contrato, art. 7º, V, da LGPD.</li><li>Prevenir abuso, controlar custos e proteger contas: legítimo interesse, art. 7º, IX.</li><li>Cumprir deveres legais e ordens de autoridades: obrigação legal, art. 7º, II, e exercício de direitos, art. 7º, VI.</li><li>Dados sensíveis que você decidir escrever (por exemplo, sobre saúde) são enviados ao provedor de IA para responder. A base legal específica (art. 11) está em revisão jurídica; evite informar o que não for necessário.</li></ul>
    </Card>
    <Card title="Atenção ao bem-estar">
      <p>O sistema analisa o texto das mensagens para identificar sinais de desabafo ou sofrimento e ajustar o tom da resposta, podendo indicar o CVV (188) e o SAMU (192). Isso não é diagnóstico nem gera um perfil salvo separadamente.</p>
    </Card>
    <Card title="Fornecedores com quem há compartilhamento">
      <ul><li>Google Firebase: login e armazenamento do histórico da conta.</li><li>Provedor de IA configurado (OpenRouter e os modelos por ele acessados, ou OpenAI): mensagens, anexos, imagens, memórias ativas e instruções.</li><li>ElevenLabs: texto para leitura em voz e áudio para transcrição.</li><li>Upstash: identificador da conta e contadores de uso.</li><li>Vercel: hospedagem, requisições e registros técnicos.</li><li>Seu navegador (por exemplo, Google ou Microsoft): quando o reconhecimento de voz nativo é usado, o áudio pode ser processado pelo fabricante.</li></ul><p>Cada fornecedor trata dados conforme os próprios termos. Alguns modelos, especialmente gratuitos, podem registrar ou usar o conteúdo enviado. Não envie informações confidenciais.</p>
    </Card>
    <Card title="Transferência internacional">
      <p>Esses fornecedores podem tratar dados fora do Brasil. Os mecanismos aplicáveis do art. 33 da LGPD e os contratos com cada um ainda precisam ser confirmados pela Neon Labs.</p>
    </Card>
    <Card title="Retenção">
      <ul><li>Conversas e espaços na nuvem: até você excluir ou apagar a conta.</li><li>Dados no navegador: até você apagar.</li><li>Registros de exclusão (só identificador, tipo e data): até a exclusão da conta.</li><li>Contadores diários de cota: cerca de 48 horas.</li><li>Totais de consumo agregados, sem conteúdo: sem prazo definido.</li><li>Registros da hospedagem e cópias nos fornecedores: prazos de cada um, a confirmar.</li></ul>
    </Card>
    <Card title="Acesso interno">
      <p>Não há criptografia de ponta a ponta. Quem administra o projeto no Firebase consegue, tecnicamente, acessar os dados armazenados.</p>
    </Card>
    <Card title="Incidentes de segurança">
      <p>Incidentes que possam causar risco ou dano relevante devem ser comunicados à ANPD e aos titulares no prazo da Resolução CD/ANPD nº 15/2024 (em regra, três dias úteis) e registrados por no mínimo cinco anos.</p>
    </Card>
    <Card title="Seus direitos">
      <p>Veja <a href="/data-rights">Direitos dos titulares</a> e use a <a href="/privacy-center">Central de privacidade</a>.</p>
    </Card>
  </LegalPage>;
}
