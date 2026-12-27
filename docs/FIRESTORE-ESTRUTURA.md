# Estrutura proposta para o Firestore

Os tipos e caminhos compartilhados estão em `lib/firestore-schema.ts`.

| Caminho | Conteúdo |
| --- | --- |
| `users/{userId}` | Nome de exibição e datas |
| `users/{userId}/preferences/main` | Preferências da interface e da voz |
| `users/{userId}/workspaces/{workspaceId}` | Nome, descrição e cor do espaço |
| `users/{userId}/conversations/{conversationId}` | Título, modelo, datas, estado e espaço |
| `users/{userId}/conversations/{conversationId}/messages/{messageId}` | Papel, texto, posição, versões e consumo |
| `users/{userId}/conversations/{conversationId}/messages/{messageId}/attachments/{attachmentId}` | Metadados e texto do anexo ou referências de mídia |

As datas usam milissegundos desde a época Unix, como no histórico atual. Ordene mensagens por `position` para manter a sequência.

O Firestore limita cada documento a 1 MiB. Para vídeos e imagens grandes, armazene os arquivos separadamente e registre apenas referências em `mediaPaths`. Textos muito grandes também precisam ser divididos ou armazenados separadamente.

Esta etapa define o esquema e os caminhos. A Nexora continua usando o armazenamento local do navegador. A leitura, gravação, sincronização e migração do histórico ainda exigem um adaptador Firestore.
