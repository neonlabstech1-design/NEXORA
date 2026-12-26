# Guia do proprietário

## Provedor de IA

Crie `.env.local` na raiz para desenvolvimento. O usuário final não informa chaves.

~~~dotenv
OPENAI_API_KEY=chave_do_proprietario
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODELS=gpt-4o-mini
~~~

Use identificadores de modelos de chat disponíveis na sua conta, separados por vírgula. O endpoint deve oferecer Chat Completions com SSE e listagem em `/models`. A Nexora compara a lista configurada com a lista retornada pelo provedor. O padrão pode ser escolhido no painel. Para provedores que não aceitam `stream_options.include_usage`, defina `OPENAI_STREAM_USAGE=false`. Nesse caso, tokens e custos podem ficar indeterminados.

## Armazenamento e custos

Localmente, o estado fica em `.nexora-data/platform.json`. Em Vercel, configure um banco Upstash Redis com REST e as variáveis `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Sem armazenamento persistente configurado em Vercel, a geração fica indisponível.

Os preços são informados pelo proprietário em USD por milhão de tokens de entrada e saída. O custo estimado usa os tokens retornados pelo provedor e os preços vigentes no momento do envio. Sem uso ou preço informado, a chamada aparece como sem custo calculado. O valor não substitui a fatura do provedor. Interrupções podem impedir que o provedor informe os tokens.

## Painel do proprietário

Configure as mesmas variáveis de armazenamento e do provedor na máquina do proprietário. Para acompanhar produção, use as credenciais do mesmo banco Redis da implantação. Execute

~~~powershell
npm.cmd run admin
~~~

Abra http://127.0.0.1:3001. O painel é um processo local separado e não é publicado como rota do aplicativo. Ele mostra disponibilidade, modelos, mensagens, tokens, custos conhecidos, planos e limites diários. Configure preços, modelo padrão e planos e salve. Atribua planos aos identificadores de navegador que aparecerem após os primeiros envios.

Os limites são por navegador anônimo e dia UTC. Limpar cookies cria um novo identificador. Para cobrança individual ou limites resistentes à troca de navegador, será necessário adicionar contas de usuários e vincular os planos a essas contas antes de uma operação comercial.

## Voz neural opcional

A leitura usa Kokoro com as vozes brasileiras Dora, Alex e Santa. Não há cobrança por chamada de uma API de voz. A máquina que executa o modelo consome recursos próprios. A transcrição por microfone continua dependendo do navegador.

Em uma máquina com Python compatível com Kokoro e eSpeak NG disponível, execute na raiz do projeto

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r voice-service/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app:app --app-dir voice-service --host 127.0.0.1 --port 8880
~~~

O modelo pode ser baixado na primeira geração. No `.env.local` do Next.js, defina `NEXORA_TTS_URL=http://127.0.0.1:8880` e reinicie o aplicativo. Em Configurações → Voz, escolha a voz. Use o botão de reprodução em uma resposta.

Na Vercel, `127.0.0.1` aponta para a própria função. Para usuários públicos, o serviço Kokoro precisa rodar em uma máquina acessível pelo backend, com sua própria capacidade de processamento e operação. A hospedagem pode ter custo. Consulte a [documentação do Kokoro](https://github.com/hexgrad/kokoro) para dependências do sistema.

## Vercel e Git

1. Crie um repositório Git com os arquivos do projeto. Não inclua `.env.local`, `.nexora-data`, `node_modules` ou `.next`.
2. Importe o repositório na Vercel como projeto Next.js.
3. Em Environment Variables, configure `OPENAI_API_KEY`, `OPENAI_MODELS`, opcionalmente `OPENAI_BASE_URL`, e as duas variáveis REST do Redis. Use ambientes separados para testes e produção.
4. Faça uma nova implantação após alterar variáveis. Abra o site e envie uma mensagem de teste. Confira o consumo no painel local conectado ao mesmo banco.
5. O endpoint de chat define duração máxima de 60 segundos. Ajuste `maxDuration` em `app/api/chat/route.ts` conforme o plano e a duração desejada.

## Referências

- [Variáveis de ambiente na Vercel](https://vercel.com/docs/environment-variables)
- [Streaming em Vercel Functions](https://vercel.com/docs/functions/streaming-functions)
- [API REST do Upstash Redis](https://upstash.com/docs/redis/features/restapi)
