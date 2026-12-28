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

O adaptador de leitura e gravação está em `lib/firestore-data.ts` e a inicialização em `lib/firestore-client.ts`.

## Configuração do app Web

Na Vercel, o proprietário deve preencher as variáveis públicas do app Web em Settings → Environment Variables e publicar novamente.

| Variável | Valor do app Nexora |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` da configuração Web do Firebase |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `nexora-ai-2ba7f.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `nexora-ai-2ba7f` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` da configuração Web do Firebase |

O SDK de Analytics é opcional e não é necessário para o Firestore.

O adaptador recebe uma instância do Firestore e o identificador do usuário. A interface ainda usa armazenamento local. A sincronização automática depende da integração da identidade de cada conta e da ligação do adaptador ao chat. Não há teste com o projeto remoto nesta etapa.
