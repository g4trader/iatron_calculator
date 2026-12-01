# Revisão de arquitetura — agenda individual e delegação

Decisão do usuário em 2026-12-01: agenda vinculada ao administrador criador por padrão, com possibilidade de delegar a outro integrante autorizado da administração. Este documento substitui a escolha de agenda institucional obrigatória nos documentos anteriores; conta institucional opcional, não conectada.

- Criador e responsável são campos distintos; responsável inicial é o criador. Delegação somente para contas administrativas ativas autorizadas; revalidar permissões no servidor. Registrar ator, responsável anterior/novo, data e revisão em histórico; controle de concorrência.
- Cada administrador autoriza sua própria conta Google via OAuth, sem compartilhar tokens. Identidade Google vinculada ao usuário local; desconexão/revogação individual.
- Tarefa interna permanece válida sem Google conectado. Sincronização opcional e explícita; tarefas com apenas prazo podem usar evento de dia inteiro se solicitado; compromissos com horário têm início/fim/fuso. Não exportar notas internas ou dados clínicos.
- Ao delegar, sincronizar com agenda do responsável apenas se ele autorizou integração e política de sincronização; caso contrário mostrar pendência, sem usar credenciais do criador como substituto. Reatribuição de evento existente requer reconciliação idempotente e cancelamento do evento anterior somente após confirmação do novo, com tratamento de falhas parciais.
- Visões minhas tarefas, delegadas por mim, equipe (conforme permissão). Notificação interna proposta para delegação e alterações; não enviar convites externos sem confirmação.
- Um único projeto Google Cloud e cliente OAuth web para múltiplos administradores; conta proprietária do projeto não determina agenda dos eventos. Revisar consentimento externo, escopos mínimos e publicação OAuth.
- Gates: testes de autorização, delegação concorrente, revogação, ausência de conexão, falha parcial e duplicação; CI e homologação. Nenhuma integração ou alteração funcional implementada neste commit.
