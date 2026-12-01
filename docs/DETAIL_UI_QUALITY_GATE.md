# Qualidade visual — telas de detalhamento

Solicitação de 01/12/2026: corrigir falta de espaçamento e hierarquia em todas as telas de detalhamento.

## Critérios de aceite

- Separação visual entre seções: referência 16px mobile e 24px desktop.
- Cabeçalho, títulos, indicadores e textos auxiliares com hierarquia clara.
- Indicadores compactos, formulários legíveis, contraste adequado e foco visível.
- Sem overflow horizontal da página; tabelas extensas podem rolar dentro de seu próprio contêiner.
- Verificar 320, 390, 768 e 1440px; testar navegação, formulários e estados vazio, erro e sucesso.
- Preservar permissões, dados e regras de negócio.
- CI aprovado não substitui inspeção visual autenticada.

## Escopo inicial

Mentory: usuário, candidatura, chamado. Pediatron: cliente, pagamento manual, auditoria. Componentes administrativos compartilhados também alterados. Revisar efeitos nas demais telas consumidoras e inventariar outros detalhamentos antes do encerramento transversal.

Estado: código alterado, inspeção visual autenticada pendente. Não considerar homologado apenas por compilação.
