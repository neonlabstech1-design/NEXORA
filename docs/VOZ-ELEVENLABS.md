# Voz ElevenLabs

A leitura de respostas usa o modelo Eleven Multilingual v2. O ditado pelo microfone continua usando o reconhecimento de voz do navegador.

## Configuração do proprietário

1. No painel ElevenLabs, obtenha uma chave de API e copie o ID de uma voz disponível na sua conta.
2. Na Vercel, abra o projeto Nexora → Settings → Environment Variables.
3. Adicione `ELEVENLABS_API_KEY` com a chave e `ELEVENLABS_VOICE_ID` com o ID da voz. Se quiser oferecer outras vozes, adicione `ELEVENLABS_VOICE_IDS` com os IDs separados por vírgula.
4. Selecione Production e os demais ambientes em que deseja usar a voz. Salve e faça um redeploy.
5. Na Nexora, abra Configurações → Voz e selecione Ouvir exemplo. A leitura automática é opcional.

O proprietário paga pelo uso conforme o plano e os créditos da ElevenLabs. Cada leitura gera uma solicitação de síntese. A chave fica no servidor e não deve ser colocada no Git. Para desenvolvimento local, use `.env.local`.

As preferências antigas de Kokoro são migradas com a leitura automática desativada para evitar consumo inesperado de créditos. O usuário pode ativá-la novamente nas configurações.
