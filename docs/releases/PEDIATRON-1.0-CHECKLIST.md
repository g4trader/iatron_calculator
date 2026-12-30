# PEDIATRON — critérios de release 1.0

Este documento descreve critérios de aceite, não declara a versão homologada. O relatório privado de homologação deve manter evidências reais sem incluir dados pessoais, segredos ou detalhes de operação sensíveis neste repositório.

## Escopo congelado
- LP principal e candidatura, login/recuperação e portal Minha Pediatron.
- CRM/Kanban, gestão administrativa de usuários e permissões, catálogo/condições, proposta, contrato, confirmação financeira, concessão, renovação, expiração e revogação.
- Trilha educacional, vídeo, progresso, materiais, onboarding e suporte.
- Folha PCR, doses de medicações, infusão contínua e prescrições de emergência exclusivamente pediátricas; modo documental e cálculo manual não equivalem a homologação terapêutica.
- Comunidade, avisos de vencimento e suporte comercial.
- Operação, privacidade, segurança, observabilidade, backup e recuperação.

## Gates de aceitação
- [ ] LP e todas as CTAs refletem a oferta real; candidatura abre no topo, valida campos, confirma recebimento e registra uma única candidatura.
- [ ] Jornada candidato -> status CRM -> proposta -> contrato -> pagamento confirmado -> acesso funciona; cancelamento/reversão e renovação preservam histórico e vigências independentes; não duplicam recibos nem acessos.
- [ ] Catálogo, condições, tabela de preços e composição correspondem à política comercial aprovada.
- [ ] Aluno, conta sem acesso, acesso vencido, teste e administrador têm permissões corretas no servidor; criação de administradores e de alunos segue jornadas distintas; aluno não acessa administração ou mídia não autorizada.
- [ ] Conteúdo mínimo de lançamento acordado com o mentor está publicado, vídeos reproduzem em mobile/desktop, progresso persiste e materiais anunciados estão disponíveis ou têm calendário explícito.
- [ ] Ferramentas clínicas apresentam apenas dados pediátricos, fontes rastreáveis, unidades/limites, entrada e erros seguros. Testes técnicos não substituem validação do responsável clínico. Itens sem validação clínica permanecem documentais ou indisponíveis para uso terapêutico.
- [ ] PCR registra data automaticamente, produz PDF legível, sem vazamento de identificação clínica. Testes de limites, arredondamento, fallbacks e acesso à API aprovados.
- [ ] E-mails de convite, verificação, recuperação e lembretes entregues a conta de teste controlada; grupo fechado restrito a beneficiários; expiração e suporte têm CTAs corretas.
- [ ] Fluxos percorridos em mobile e desktop com contraste, foco, estados vazios, erro, carregamento e feedback de sucesso.
- [ ] CI geral e integração comercial aprovadas; logs sem regressões críticas no período verificado; rollback documentado; backups verificáveis e restauração ensaiada sem sobrescrever produção.
- [ ] Aprovação final técnica, comercial e clínica, com versão/commit/deploy identificados e evidências de cada gate.

## Ordem de execução
P0: segurança, integridade comercial/financeira, acesso e clínica, conteúdo mínimo, recuperação. P1: UX, comunicações, cobertura e operação. V1.1: melhorias sem impacto no compromisso de lançamento. Não adicionar novos módulos ou integrações sem reabrir a decisão de escopo. Não executar compras simuladas, alterações em cadastros reais ou recuperação destrutiva em produção.
