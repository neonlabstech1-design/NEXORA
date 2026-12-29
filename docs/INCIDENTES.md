# Plano de resposta a incidentes (proposta, a aprovar pela Neon Labs)

Responsável: a definir. Substituto: a definir.

1. Conter: trocar chaves (Firebase, IA, ElevenLabs, Upstash), bloquear contas ou rotas, preservar registros.
2. Registrar todo incidente, mesmo o não comunicado, e guardar por no mínimo 5 anos (Res. CD/ANPD 15/2024, art. 10).
3. Avaliar se há risco ou dano relevante aos titulares.
4. Se houver, comunicar ANPD e titulares em 3 dias úteis (arts. 6º e 9º; em dobro para agente de pequeno porte). Complemento à ANPD em até 20 dias úteis.
5. Corrigir a causa, testar e registrar o aprendizado.

Onde olhar: registros da Vercel com o campo "security" (auth_rejected, quota_blocked, account_forgotten), console do Firebase e painéis dos fornecedores.
