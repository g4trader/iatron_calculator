# Pediatron — Master Plan de Consolidação V1.0
Marco 787 — 04/12/2026. Diretrizes aprovadas pelo responsável do produto.

## Missão
Concluir uma plataforma premium, comercialmente operacional, segura e escalável. Priorizar jornadas completas e autonomia operacional, não volume de funcionalidades.

## Governança
- P0: impedimentos ao lançamento, integridade financeira, acesso e segurança.
- P1: experiência, aquisição, onboarding, automação essencial e escalabilidade.
- P2: otimizações de funções operacionais; após V1.0.
- P3: expansão e inovação; backlog.
- Congelar expansão não essencial. Não reabrir funções homologadas sem evidência de defeito ou dependência crítica.
- Cada entrega deve ter escopo fechado, evidência de implementação, testes, critério de aceite e responsável pela validação. Não contar inspeções como entregas.
- Até V1.0: CI obrigatório, deploy direto em produção, rollback identificável, homologação em produção. Sem preview/staging adicional. Após V1.0, instituir ambientes separados.
- Não criar vendas fictícias, disparar notificações reais ou alterar direitos de clientes para testar sem controle explícito.

## Ordem de execução
| Entrega | Prioridade | Critério de aceite |
|---|---|---|
| Motor comercial único | P0 | Contratação não contorna catálogo, proposta, contrato e financeiro; fluxo legado limitado a modalidades não comerciais após validar compatibilidade |
| Conversão experimental | P0 | Oferta de lançamento vigente de R$ 3.600; primeira venda, sem duplicar matrícula, receita ou benefícios; direitos existentes preservados |
| Ciclo financeiro e renovação | P0 | Proposta, aceite, contrato, recebíveis, recebimento, conciliação, estorno e renovação homologados; oferta de renovação ativada somente após validação |
| Direitos e indicadores | P0 | Mentory 6 meses, PCR 12 meses e WhatsApp do pacote 6 meses; períodos independentes; dashboard sem dupla contagem de titulares |
| Jornada de aquisição | P1 | LP mobile, CTA, cadastro, candidatura, contratação e eventos de conversão validados |
| Jornada de entrega | P1 | Onboarding, conteúdo, progresso, suporte e acesso aos benefícios validados; conteúdo mínimo definido pelo responsável |
| Design system | P1 | Componentes e fluxos principais consistentes, sem excesso de informação; aceite visual mobile/tablet/desktop |
| Operação e escala | P1 | CRM, tarefas, responsáveis, alertas e rotinas essenciais operáveis; medir esforço manual e gargalos |
| Segurança e resiliência | P0/P1 | Isolamento, permissões, revogação, LGPD, recuperação, observabilidade e rollback validados; carga representativa definida |
| Certificação V1.0 | Marco | Todos os bloqueios críticos resolvidos, evidências de testes e aceite executivo explícito |

## Primeira entrega
Unificar entrada comercial administrativa e conversão experimental. Reutilizar motor existente, sem reconstrução. Verificar compatibilidade de acessos legados e novos antes de bloquear rota antiga. Não ativar oferta de renovação nem alterar alunos reais até homologação. Testar preço vigente, autorização, duplicidade, vigências, reflexo financeiro e preservação de progresso. Publicar somente após CI.

## Evidências iniciais e limites
CI consolidado aprovado anteriormente; deploy premium publicado, aceite visual pendente. Última auditoria do banco: três produtos, dois alunos experimentais ativos, zero contratos e assinaturas no novo motor; oferta de lançamento ativa e renovação inativa. Esses dados são um retrato anterior, não monitoramento atual. A LP e a segurança integral ainda não foram auditadas nesta fase. Não atribuir percentuais sem critérios e evidências.

## Definition of Done
Código revisado, testes relevantes aprovados, CI verde, deploy confirmado, jornada homologada, dados e permissões preservados, regressões avaliadas e evidências registradas. Diferenciar implementado, publicado e homologado. Reportar bloqueios e decisões não autorizadas. Aceite executivo para V1.0.
