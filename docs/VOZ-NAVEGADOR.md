# Voz neural no navegador

A leitura usa Kokoro com processamento local no navegador. O primeiro uso baixa o modelo ONNX do Hugging Face e pode demorar. O modelo fica sujeito ao cache e à memória disponíveis no dispositivo. O microfone continua usando a transcrição oferecida pelo navegador.

Em Configurações → Voz, escolha a voz e use Ouvir exemplo. O botão de leitura nas respostas usa a mesma configuração.

O comando de build prepara os arquivos de eSpeak NG e das vozes a partir das dependências instaladas. O eSpeak NG é distribuído sob GPL-3.0. A licença acompanha os arquivos gerados em `/voice-assets/COPYING`. O código-fonte do componente está em https://github.com/echogarden-project/espeak-ng-emscripten e https://github.com/espeak-ng/espeak-ng.

O modelo está em https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX. A síntese não exige uma chave de API de voz.
