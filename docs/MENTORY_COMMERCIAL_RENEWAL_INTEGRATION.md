# Renovação comercial — integração
## Regras
- Nova contratação não implica renovação. A proposta de renovação deve identificar explicitamente a assinatura anterior, do mesmo titular e produto.
- Preservar proposta, contrato, recebíveis e direitos anteriores. Não alterar preço histórico nem presumir preço de renovação.
- Uma assinatura anterior pode originar no máximo uma renovação ativada; aplicar unicidade no banco e transação serializável. Renovação seguinte referencia a sucessora.
- Validar titular, contrato formalizado, composição versionada e confirmação administrativa.
- Para Mentoria, início do novo período = máximo entre agora e fim anterior. Para benefício correspondente não revogado, calcular período individual a partir do fim anterior. Benefício novo não começa antes do início do novo produto. Benefício revogado exige decisão explícita, não reativação silenciosa.
- A consulta de direitos deve permitir benefício vigente independentemente da data de início do produto quando houver termos individuais válidos; revisar invariantes antes de implementar.
- Revogação anterior, mudança de composição, renovação de avulsos e sobreposição com contratos legados exigem política explícita antes de ativação.
## Gate
Testar concorrência, titular incorreto, produto incorreto, renovação antecipada, expirada, revogada, benefício independente, nova contratação sem renovação, auditoria e preservação de receitas. Não publicar antes de migração protegida e CI.
