# Incidente — candidaturas administrativas

01/12/2026 12:03 UTC: usuário relata que clicou em Candidaturas no admin e a tela não carregou. Prioridade alta antes da expansão do CRM. Versão de produção 0d324fb.

Inspeção inicial: rota e link presentes no código; consulta de logs de erro Vercel dos últimos 15 minutos sem registros. Causa não confirmada. Reproduzir com sessão administrativa, comparar acesso direto e navegação interna, verificar resposta HTTP/RSC, permissões e consultas ao banco. Não considerar resolvido sem reteste.
