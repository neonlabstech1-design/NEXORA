import { Card, LegalPage, legalMetadata } from '../../components/LegalPage';
import { legal, show } from '../../lib/legal';
export const metadata = legalMetadata('Termos de Uso');
export default function TermsPage() {
  return <LegalPage path="/terms" title="Termos de Uso" intro="Regras para usar a Nexora.">
    <Card title="O serviço">
      <p>A Nexora é um assistente de inteligência artificial da {legal.company}, com conversa por texto e voz. Recursos podem mudar ou ficar indisponíveis e têm limites de uso.</p>
    </Card>
    <Card title="Respostas de IA">
      <p>Respostas podem estar erradas ou desatualizadas. Confira informações importantes. A Nexora não substitui profissionais de saúde, jurídicos ou financeiros. Em emergência, ligue 192 (SAMU); para apoio emocional, 188 (CVV).</p>
    </Card>
    <Card title="Sua conta e seu conteúdo">
      <p>Você é responsável pela sua conta Google e pelo que envia. Só envie conteúdo que tenha direito de usar. Ao enviar, você autoriza o processamento necessário para responder, inclusive pelos fornecedores listados na Política de Privacidade.</p>
    </Card>
    <Card title="Uso proibido">
      <ul><li>Atividades ilegais, fraude, assédio ou violação de direitos.</li><li>Conteúdo de exploração ou abuso de crianças e adolescentes.</li><li>Burlar limites, atacar o serviço ou automatizar acesso sem autorização.</li></ul>
    </Card>
    <Card title="Idade mínima">
      <p>A idade mínima e as regras para crianças e adolescentes ainda precisam ser definidas pela Neon Labs. Hoje não há verificação de idade na Nexora.</p>
    </Card>
    <Card title="Planos e cobrança">
      <p>Não há cobrança ativa. Condições de planos pagos serão publicadas antes de qualquer contratação.</p>
    </Card>
    <Card title="Encerramento e lei aplicável">
      <p>Você pode apagar sua conta na <a href="/privacy-center">Central de privacidade</a>. Contas que violem estes termos podem ser bloqueadas. Aplica-se a lei brasileira, preservados os direitos do consumidor.</p>
    </Card>
  </LegalPage>;
}
