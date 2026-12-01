# Google Calendar — configuração institucional

Conta aprovada: iatron.edtech@gmail.com.
Fuso padrão proposto: America/Sao_Paulo.
Projeto Google Cloud sugerido: Pediatron Mentory.
Habilitar Google Calendar API. Configurar consentimento OAuth para usuários externos (conta Gmail pessoal), inicialmente em teste com a conta institucional. Cliente OAuth do tipo Web. Origem HTTPS https://www.pediatron.com.br. Callback planejado https://www.pediatron.com.br/api/mentory/calendar/oauth/callback; ainda não implementado. Configurar credenciais diretamente na Vercel após implementação; não armazenar segredos no GitHub. Validar identidade da conta autorizada e permissões de calendário antes de habilitar sincronização. Escopos mínimos por fase. Avaliar verificação OAuth e expiração de refresh tokens no modo teste antes da produção.
Nenhuma conexão ou evento externo criado até o momento.
