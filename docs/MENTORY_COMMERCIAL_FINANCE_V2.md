# Mentory — Comercial e Financeiro V2

## Decisão de negócio — 2026-12-02
Preço de lançamento informado pelo usuário: BRL 3600,00. Schema MentorySubscription contém priceCents e renewalPriceCents com default 600000; isso é referência técnica, não confirmação de preço público ou renovação. Se preço de tabela confirmado em BRL 6000, desconto de lançamento é 40% (BRL 2400). Vigência de acesso conforme PRD anterior: seis meses. Não alterar contratos existentes, defaults, preço de renovação ou publicar oferta sem validação.

## Catálogo proposto
Produtos e serviços com código, nome, descrição, status, vigência, moeda, preço de tabela versionado, oferta promocional, início/fim, elegibilidade, condições de pagamento, limites de desconto e permissões. Mentory e PCR devem ter receitas segregadas. Não pressupor condições de parcelamento, juros, taxas ou prazo da campanha.

## Contratos e financeiro
Venda consultiva via WhatsApp, sem checkout obrigatório. Snapshot imutável do preço, oferta, desconto, condições, produto e versão no contrato. Separar contrato, parcelas, recebimentos confirmados, conciliação, estornos e cancelamentos. Vincular explicitamente recebimento ao contrato/parcela; impedir dupla contagem; auditar alterações e exceções. Não inferir recebimento de acesso ativo. Valores em centavos, BRL, datas de competência e caixa distintas. Permissões financeiras específicas, histórico e segregação de produtos. Migração e backfill somente após auditoria e confirmação; não inventar valores históricos.

## Dashboard V2
Vendas contratadas, recebimentos, saldo a receber, vencidos, ticket médio, evolução mensal, potencial de renovação (não receita garantida), funil comercial, operação e educação. Dados ausentes devem aparecer como indisponíveis, não zero fictício. Priorizar finanças e UX mobile compacta. Valores ilustrativos nunca em produção.

## Pendências de validação
Preço de tabela, renovação, formas de pagamento, parcelamento, juros, vigência da campanha, descontos excepcionais e regras de cancelamento. Auditar PlanCatalog/PlanPrice e ManualPayment existentes antes de criar entidades redundantes. Nenhuma alteração operacional ou financeira autorizada por este documento.

## Confirmação comercial — 2026-12-02 18:51 UTC
Usuário confirmou preço de tabela BRL 6000 e lançamento BRL 3600, desconto 40%. Renovação e condições de pagamento continuam indefinidas.

## Auditoria estrutural do catálogo existente
PlanCatalog possui código enum Plan único; PlanPrice possui unicidade por catálogo e ciclo, sem histórico de ofertas simultâneas. License possui clinicalProduct e relação ManualPayment, mas MentorySubscription não possui vínculo direto com ManualPayment. Portanto preservar catálogo de planos e licenças existente; propor catálogo comercial versionado complementar, com associação explícita aos produtos de acesso, sem reutilizar preço de assinatura como recebimento. Não alterar schema existente até definir integridade dos contratos e migração.
