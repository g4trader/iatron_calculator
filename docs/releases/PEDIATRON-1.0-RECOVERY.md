# PEDIATRON 1.0 — recuperação e continuidade operacional

## Objetivo e limite
O ensaio automatizado de recuperação usa exclusivamente o PostgreSQL descartável do workflow `Mentory Commercial Homologation`: depois de simular a jornada comercial e educacional, cria um dump lógico, restaura em outro banco do mesmo container efêmero e compara as contagens, fingerprints das linhas, constraints e índices. Nenhum banco hospedado é criado, nenhum segredo de produção é utilizado e o dump não é publicado como artefato. O ensaio não valida a recuperação física, as políticas de acesso do provedor, os objetos de mídia ou os serviços externos de produção.

## Evidências necessárias para a V1.0
- Banco PostgreSQL: confirmar no painel do provedor a existência e a data do último backup bem-sucedido, retenção, janela de perda aceitável (RPO) e responsável. Registrar evidência privada sem credenciais, sem dados de pessoas e sem copiar banco para o repositório.
- GCS: conferir proteção e políticas de recuperação dos buckets privados de mídia original, HLS e arquivos; backup do banco não recupera objetos de storage. Conferir amostras de objetos e capacidade de restaurá-los sem publicar conteúdo.
- Firestore: verificar configuração e evidência de exportação/recuperação das coleções utilizadas; não presumir que a migração inicial representa backup recorrente.
- Vercel/Cloud Run: registrar último deploy conhecido como saudável, digest/revisão anterior utilizável e compatibilidade com o esquema atual. Manter os procedimentos de rollback separados de restauração de dados.
- Comunicações, identidade e segredos: verificar configuração e procedimento para restabelecer integrações sem expor chaves; testar os fluxos de autenticação e e-mail controladamente após recuperação.
- Registrar tempo observado do ensaio e definir RTO/RPO de produção com o responsável. Tempo em CI não mede o tempo real de recuperação de produção.

## Procedimento de incidente (não executar durante homologação)
1. Classificar impacto, preservar logs mínimos e evidências privadas, identificar último estado saudável. Evitar alterações concorrentes e bloquear escritas afetadas somente com autorização operacional.
2. Se for regressão de código sem corrupção de dados, priorizar rollback compatível com o banco e confirmar a versão ativa.
3. Se houver corrupção de dados, confirmar backup, ponto de recuperação escolhido e perda potencial; preservar o estado atual antes de qualquer restauração. A restauração in-place pode eliminar transações posteriores e causar indisponibilidade. Exigir decisão explícita do responsável antes de executá-la.
4. Avaliar a recuperação em destino isolado autorizado e protegido antes de substituir dados reais. Durante o desenvolvimento da V1.0 o ensaio em CI é o caminho sem novo ambiente hospedado; não restaurar produção apenas para testar.
5. Verificar integridade de contas, contratos, recebimentos, conciliações, vigências, permissões, progresso e vínculos de mídia; validar login de teste, dashboard, rotas, vídeo e ferramentas críticas. Não gerar cobrança ou comunicação real para simular.
6. Retomar operação após aceite, monitorar logs e reconciliar alterações ocorridas depois do ponto recuperado.
7. Documentar horário, versão, responsável, ponto restaurado, lacunas e medidas preventivas no registro privado de incidentes.

Referência: [Supabase Database Backups](https://supabase.com/docs/guides/platform/backups). O plano, retenção e backup efetivamente disponíveis devem ser confirmados no painel do projeto; as características do provedor não são evidência de que um backup específico existe.
