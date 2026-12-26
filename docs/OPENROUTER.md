# OpenRouter na Nexora

1. Crie uma conta em https://openrouter.ai e uma chave em https://openrouter.ai/keys.
2. Na Vercel, abra o projeto e vá a Settings → Environment Variables.
3. Adicione `OPENROUTER_API_KEY` com a chave do proprietário e `OPENROUTER_MODELS` com o valor `free`. Selecione Production.
4. Salve e faça Redeploy em Deployments.
5. Abra a Nexora e envie uma mensagem. O seletor mostra os modelos gratuitos encontrados no catálogo.

O padrão é `free`, que inclui `openrouter/free`, que escolhe um modelo gratuito disponível. Modelos gratuitos têm limites e podem ficar indisponíveis. Consulte https://openrouter.ai/docs/faq.

Para oferecer modelos pagos, defina `OPENROUTER_MODELS` como `all` ou como uma lista de IDs separados por vírgula. Isso pode gerar cobranças na conta do proprietário. O catálogo é atualizado a cada cinco minutos por instância.

Localmente, copie `.env.example` para `.env.local`, configure a chave e execute `npm.cmd run dev` depois de `npm.cmd ci`.

## Dados da plataforma

Sem Redis, a Vercel mantém métricas e limites temporariamente por instância. Para persistência e limites compartilhados, configure `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. O painel local do proprietário está descrito em [PROPRIETARIO.md](PROPRIETARIO.md).

O custo informado pelo OpenRouter no streaming tem prioridade sobre a estimativa por tokens. A fatura do provedor é a referência final.
