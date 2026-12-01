# Decisão de infraestrutura — Google Calendar

Decisão explícita do usuário em 2026-12-01: reutilizar o projeto GCP existente do Iatron/Pediatron e a conta Gmail já vinculada à infraestrutura e documentação. Não criar novo projeto, não trocar nem adicionar conta proprietária institucional. Esta decisão prevalece sobre instruções anteriores de criação de projeto ou escolha de conta institucional.

Antes de configurar: identificar o projeto existente e a conta proprietária pelos registros atuais, verificar Calendar API, consentimento OAuth e clientes existentes. Não alterar escopos, callbacks ou credenciais de login existentes sem avaliar impacto. Preferir cliente OAuth dedicado no mesmo projeto se necessário para isolar autorização de calendário do login. Administradores autorizam individualmente acesso à própria agenda; isso não altera propriedade ou IAM do GCP. Não solicitar segredos no chat.

Identidade exata do projeto e conta proprietária ainda não verificadas nesta etapa. Nenhuma alteração GCP ou conexão OAuth realizada.
