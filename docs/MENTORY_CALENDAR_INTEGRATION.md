# Mentory — Agenda integrada
## Escopo
Tarefas internas permanecem independentes. Agendamentos têm início, fim, fuso IANA, responsável, vínculo opcional com aluno ou candidatura e status. Agenda institucional e agendas individuais mediante autorização.
## Fases
1. OAuth Google separado do login Pediatron, autorização administrativa, state de uso único vinculado à sessão, PKCE, callback HTTPS. Tokens exclusivamente no servidor, refresh token criptografado com chave externa ao banco, revogação e desconexão.
2. Agenda local e criação explícita de evento Google, identificador externo estável, idempotência, fila de sincronização e tratamento de falhas. Não enviar relatos clínicos ou notas internas. Convites somente mediante confirmação explícita.
3. Consulta free/busy, Google Meet quando permitido pelo calendário, reagendamento e cancelamento.
4. Sincronização de alterações externas com sync tokens, reconciliação e política explícita de conflitos; não sobrescrever silenciosamente alterações locais. Renovar canais de notificação se utilizados.
## Configuração externa
Projeto Google Cloud, Calendar API, tela de consentimento, cliente OAuth web, callback proposto https://www.pediatron.com.br/api/mentory/calendar/oauth/callback (somente após implementação), escopos mínimos conforme funcionalidades, segredos configurados diretamente na Vercel. Verificar requisitos de publicação e revisão OAuth. Não reutilizar credenciais do conector ChatGPT.
## Gates
Testes de autorização, isolamento entre contas, replay OAuth, expiração, revogação, duplicação de eventos, falhas externas, conflitos, fusos, convites e privacidade. CI, migration protegida, deployment production e homologação autenticada.
Central de tarefas publicada em 4e82bad; homologação funcional pendente. Nenhuma conta Google autorizada ou evento externo criado por este documento.
