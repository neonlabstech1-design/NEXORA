# Segurança da NEXORA (Fase 1)

## Antes de publicar
1. Configure na Vercel: variáveis NEXT_PUBLIC_FIREBASE_*, UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN. Sem elas, IA e voz ficam bloqueadas.
2. Teste login, chat, voz e sincronização em um deploy de preview (a CSP não foi testada em navegador).
3. Valide firestore.rules no emulador ou no Rules Playground antes de publicar.

## Comportamento
- Chat, voz e transcrição exigem login Google (ID Token validado no servidor).
- Cotas por UID, atômicas, no Redis. Planos atribuídos pelo ID de cookie antigo precisam ser reatribuídos ao UID.
- Token revogado continua aceito até expirar (cerca de 1 hora).
- O contexto enviado ao modelo é recortado com aviso; o histórico salvo não muda.
- Exclusões são gravadas em users/{uid}/tombstones.

## Testes
`npm run build && npm test` (requer redis-server instalado).
