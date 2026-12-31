# Pediatron 1.0 — encerramento do ciclo de desenvolvimento

**Data de aceite de escopo:** 31/12/2026 (America/Sao_Paulo)  
**Versão:** 1.0.0  
**Status:** ciclo de desenvolvimento encerrado por decisão de produto; operação e manutenção iniciadas.  
**Domínio de produção:** https://www.pediatron.com.br

## 1. Decisão

A primeira versão reúne aquisição, seleção, gestão comercial, gestão de usuários e acessos, aprendizado, ferramentas pediátricas e operação de infraestrutura. O responsável pelo produto aprovou o encerramento do escopo técnico nesta data. Novas funcionalidades ficam para versões posteriores; falhas e riscos operacionais permanecem sujeitos a correção.

O aceite de escopo não é certificação clínica, auditoria de segurança integral, validação legal/comercial independente nem evidência de que cada cenário real foi exercitado em produção. O [checklist original](PEDIATRON-1.0-CHECKLIST.md) permanece como histórico dos critérios de homologação; seus itens não são automaticamente aprovados por este termo. Os pontos ainda sem evidência são explicitados abaixo.

## 2. Escopo entregue

| Área | Entrega V1.0 |
|---|---|
| Aquisição | Landing page principal, pré-matrícula/candidatura, navegação pública e entrada nas áreas autenticadas. |
| CRM | Gestão de candidaturas com Kanban, pesquisa, perfis e transição de status. |
| Comercial | Catálogo e composição de produtos, condições, propostas, contratos, confirmação financeira, concessão/renovação e vigências independentes. |
| Identidade e acessos | Login, recuperação, Minha Pediatron, gestão administrativa de conta/perfis, acessos, expiração e suporte à contratação/renovação. |
| Educação | Módulos, aulas, materiais, reprodução, progresso, onboarding e gestão do conteúdo; publicação progressiva sob responsabilidade do mentor. |
| Ferramentas | Folha PCR, Doses de medicações, Infusão contínua e Prescrições de Emergência; conteúdo e cálculos sujeitos aos limites e à revisão clínica aplicável. |
| Comunicação e experiência | Suporte, comunidade, avisos de vencimento, revisão de UX responsiva e identidade visual institucional. |
| Infraestrutura | Frontend na Vercel, API clínica e recursos operacionais no Google Cloud corporativo, PostgreSQL no Supabase; backup lógico, ensaio de restauração e monitoramento de falhas/ausência. |

## 3. Baseline técnica auditável

- Branch operacional: `design/lp4-v1-production`.
- Aplicação ativa na Vercel, confirmada READY em 31/12/2026: commit [39faed3](https://github.com/g4trader/iatron_calculator/commit/39faed3ee97893d76cdd92e2478ba502dad3a48b).
- Base de código e operações imediatamente anterior ao registro de encerramento: [483bb90](https://github.com/g4trader/iatron_calculator/commit/483bb9000ccaa5d0d1a359c5dcfa2717fe7e8526). A [comparação](https://github.com/g4trader/iatron_calculator/compare/39faed3ee97893d76cdd92e2478ba502dad3a48b...483bb9000ccaa5d0d1a359c5dcfa2717fe7e8526) contém mudanças em CI, documentação e operações de backup/recuperação, sem mudança nos arquivos frontend/backend publicados.
- A marcação de versão deve referenciar o commit que contém este documento, não alterar o aplicativo publicado, executar migração ou modificar infraestrutura.

## 4. Evidência e limites

| Evidência | Resultado |
|---|---|
| [CI geral frontend/backend](https://github.com/g4trader/iatron_calculator/actions/runs/52815978320) | Sucesso no commit da aplicação publicada. |
| [Homologação comercial](https://github.com/g4trader/iatron_calculator/actions/runs/52815978336) | Sucesso em testes automatizados controlados; não demonstra uma primeira venda real. |
| [Ensaio de recuperação em CI](https://github.com/g4trader/iatron_calculator/actions/runs/52831388077) | Sucesso, banco descartável sem sobrescrever produção. |
| [CI do backup](https://github.com/g4trader/iatron_calculator/actions/runs/52962083498) | Sucesso na base operacional de encerramento. |
| Backup real PostgreSQL | Execução manual bem-sucedida e objeto privado com integridade conferida em 31/12/2026, conforme evidência operacional. |
| Monitoramento | Políticas de falha e ausência instaladas; envio de notificação de teste isolada confirmado pelo destinatário em 31/12/2026. Não houve falha intencional do backup ou modificação de dados de produção. |
| UX, acessos e comercial | Implementados, revisados e cobertos por cenários automatizados; não implica que todos os perfis, integrações e dispositivos tenham sido novamente testados ao vivo nesta data. |

Documentação operacional: [procedimento de backup](../../ops/backup/README.md) e [recuperação](PEDIATRON-1.0-RECOVERY.md). Evidências privadas de operação devem permanecer fora deste repositório público.

## 5. Acompanhamento pós-encerramento

| Prioridade | Atividade | Critério de conclusão | Responsabilidade |
|---|---|---|---|
| P0 operacional | Confirmar a primeira execução automática do backup, prevista para 01/01/2027 às 03:00 BRT, se o agendamento estiver ativo. | Execução do job bem-sucedida com BACKUP_OK e objeto novo; verificar que apenas as políticas de produção permanecem após a limpeza do teste. | Infraestrutura |
| P0 conteúdo | Prosseguir com produção/publicação das aulas pelo mentor. | Conteúdo disponibilizado e promessas comerciais alinhadas a calendário de publicação real; não apresentar rascunhos como conteúdo entregue. | Mentor / produto |
| P0 clínica | Validar continuamente regras, fontes, limites e materiais por responsável clínico. | Registrar validação por versão para utilização terapêutica; itens não validados devem manter caráter documental ou permanecer indisponíveis para uso terapêutico. Não inferir homologação clínica de aprovação de produto ou testes de software. | Responsável clínico |
| P0 operação comercial | Acompanhar primeira venda, concessão de acesso, renovação, conciliação e atendimento reais. | Evidência de operação consentida, histórico sem duplicidades e suporte efetivo; testes sintéticos não substituem esse acompanhamento. | Comercial / produto |
| P1 continuidade | Confirmar comunicações reais de convite, recuperação e lembretes; verificar proteção/recuperação independente de Firestore e mídia e testar plano de continuidade. | Evidências registradas de entrega; RPO/RTO definidos e revisão periódica. O dump PostgreSQL cobre apenas o schema público da aplicação, não todo o ecossistema. | Engenharia / operação |
| P1 qualidade | Monitorar regressões, latência, segurança, privacidade, qualidade dos dados e feedback dos usuários. | Triagem e correção de problemas por impacto; escalonar imediatamente riscos clínicos, de acesso, financeiros ou de dados. | Engenharia / produto |

Esses itens permanecem acompanhados; o aceite de encerramento não os elimina nem autoriza uso clínico de material não validado. O fechamento é do ciclo de desenvolvimento, não de todas as atividades de operação.

## 6. Governança de evolução

- `1.0.x`: correções de falhas, segurança e regressões com testes e registros de alteração; não introduzir funcionalidades novas fora da correção necessária.
- `1.1.0`: novas funcionalidades e refinamentos priorizados a partir da experiência real, com aceite de produto e manutenção das jornadas essenciais.
- Manter a referência 1.0.0 imutável; alterações posteriores são novos commits/versões, não movimentações da tag de fechamento.
- Não mudar as definições comerciais, permissões, regras clínicas ou compromissos de conteúdo sem aceite responsável.
- Diante de incidente, preservar evidências, avaliar rollback compatível com o banco e seguir o plano de recuperação; nunca restaurar sobre produção como teste.

**Encerramento registrado:** 31/12/2026. A Pediatron passa da fase de desenvolvimento da primeira versão à manutenção, operação e evolução orientada por uso.
