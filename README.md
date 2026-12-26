# Nexora AI

Chat em Next.js com streaming, Canvas editável, histórico local, espaços de trabalho e central de comandos.

## Iniciar localmente

Requer Node.js 20.9 ou superior e npm.

~~~powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
~~~

Abra http://localhost:3000. A interface funciona sem provedor. Para respostas reais, o proprietário configura o servidor conforme o [Guia do proprietário](docs/PROPRIETARIO.md).

## Funcionalidades

- Chat com streaming, interrupção, edição, regeneração, Markdown e anexos de texto.
- Canvas lateral ajustável com edição, prévia, tabelas, diagramas simples, versões e exportação.
- Histórico, espaços, arquivamento, conversas temporárias e preferências locais.
- Central de comandos em Ctrl/Cmd + K, modo Focus e atalhos.
- Perfis de resposta, memória opcional explícita e voz conforme suporte do navegador.
- Painel local separado para o proprietário, limites por plano, modelos, preços e consumo informado pelo provedor.

## Verificar

~~~powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:integration
~~~

O teste usa um provedor simulado local e armazenamento temporário. Respostas reais exigem credenciais do proprietário.

## Organização

- `components/Nexora.tsx` organiza chat e navegação.
- `components/Canvas.tsx` implementa o Canvas.
- `components/Settings.tsx` e `components/Voice.tsx` implementam preferências e voz.
- `app/api/chat/route.ts` encaminha o streaming e registra o consumo.
- `lib/platform-store.mjs` mantém limites, preços e métricas.
- `scripts/admin.mjs` e `scripts/admin.html` executam o painel local do proprietário.
- `app/globals.css` e `components/Brand.tsx` definem a identidade visual.

## Publicação

Para usar o OpenRouter, siga o [guia de configuração](docs/OPENROUTER.md).

Consulte [docs/PROPRIETARIO.md](docs/PROPRIETARIO.md) para configurar provedor, armazenamento persistente, painel e Vercel. O projeto está preparado para integração Git. Nenhuma implantação foi executada.

Para ativar a leitura neural no dispositivo, consulte o [guia de voz](docs/VOZ-NAVEGADOR.md).

A interface usa superfícies translúcidas e permite ativar a leitura automática em Configurações → Voz.
