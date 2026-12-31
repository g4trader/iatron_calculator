# Private application database backup — operational runbook

The job creates a custom-format PostgreSQL 17 dump of **public** (schema and rows) in a dedicated GCS bucket. It runs at 03:00 America/Sao_Paulo, stores a new object with SHA-256 metadata and verified CRC32C for every successful run, and never prints object contents or credentials. Lifecycle deletion starts at 30 days, with 7-day soft-delete recovery. The first successful job execution is required before the scheduler is installed. These are proposed operational defaults and not proof of a successful production backup.

## One-time setup in a trusted administrator terminal

Prerequisites: authenticated Google Cloud CLI, Python 3, the Supabase session-pooler host (port 5432) and current database administrator password, the CA PEM from the database connection settings, and access to the corporate GCP project. Use a checkout of the reviewed commit. Do not paste database URLs or passwords into chat, shell history, GitHub, CI logs or tickets.

```bash
bash ops/backup/setup.sh GCP_PROJECT GCP_ACCOUNT SUPABASE_PROJECT_REF
```

If an enabled secret version is absent, the script prompts separately for the session-pooler host (or the dashboard URI template with a literal password placeholder), the current database password (hidden; enter the original password without URL encoding), and the local CA certificate path. Direct/transaction pooler strings and URIs containing passwords are rejected. Do not reset the live database password to run this setup. It uses a dedicated role with SELECT in public and BYPASSRLS (necessary to dump RLS-protected tables), no admin/write privileges, and a read-only transaction default. It refuses a wrong project/role, unexpected owners, inherited CREATE or table write privileges, or an incorrect existing bucket. It grants future SELECT for objects owned by postgres. The owner credential is not placed in Secret Manager; only the generated dedicated password and CA are stored. The raw password is not included in SQL. The local secret-setting step never prints credentials. If role provisioning fails after commit, inspect the role and secret before rotating or resuming; do not replace it with the administrative database account. Do not weaken TLS verification. If the managed pooler rejects the role or CA, resolve with the provider.

### Alternative when the production password is unavailable (macOS)

Use an authenticated Supabase SQL Editor rather than resetting the production database password:

```bash
PEDIATRON_BACKUP_PROVISION_MODE=sql-editor bash ops/backup/setup.sh GCP_PROJECT GCP_ACCOUNT SUPABASE_PROJECT_REF
```

Optional local environment inputs: `PEDIATRON_BACKUP_HOST` (valid session-pooler host) and `PEDIATRON_BACKUP_CA_PATH` (local certificate). The terminal generates a high-entropy dedicated password, computes a SCRAM verifier locally and copies only the guarded role-creation SQL to the macOS clipboard. Paste into a new query in the correct project's authenticated SQL Editor, run it, and confirm `BACKUP_ROLE_CREATED` in the terminal with `SQL_EXECUTADO`. Do not send SQL/verifiers through chat or save them in shared documents. The SQL transaction validates identity, table ownership and access constraints before committing. The terminal remains open so the newly generated password stays in memory; it verifies the dedicated connection with full TLS before transferring the credential to Secret Manager. If the terminal closes or verification fails after role creation, inspect and recover the role explicitly before running again. Existing roles are never overwritten. SQL Editor history may retain the high-entropy verifier (not the original password). 

Cloud Build builds from the runtime-only folder; the application and credentials are not part of the build context. If Cloud Build lacks permission on the dedicated registry, authorize only its actual build identity on that repository, not project-wide Editor. The job runs with a dedicated runtime service account granted bucket-level objectCreator and secret-level secretAccessor; the scheduler account only invokes the job. Inherited project/org permissions must be independently reviewed. No service-account key is created.

The script can resume after GCP resource failures; existing resources with the reserved names should be inspected before re-running. It deploys the backup job with a verified image digest and pinned secret version. Never point the script at a different database. Existing scheduler configuration is displayed rather than overwritten.

## Verification after setup

- Confirm Cloud Run job execution succeeded, and the logs contain BACKUP_OK plus size and SHA-256; check that the GCS object exists with matching SHA-256 metadata, correct owner and private access. Check IAM and check next scheduled execution.
- Confirm first scheduled execution and establish failure/missing-backup alerting for the operational owner. A scheduler HTTP success is not proof of a successful backup.
- The runtime verifies archive structure (required tables) and decompresses the entire dump. The CI exercises dump/restore against synthetic PostgreSQL 17 data, including RLS-enabled tables; it never uses production credentials or uploads an artifact.
- Verify the existing application, and record RPO target of 24h (only achieved while job succeeds) and measured RTO from an authorized restore rehearsal.

## Recovery boundary

The dump covers the application public schema, not managed auth/storage/realtime schemas, GCS objects, Firestore, secrets, database roles, or other infrastructure. It intentionally excludes object ownership and ACLs; restore these and provider permissions from reviewed migrations, roles and grants. RLS policies/DDL may depend on managed functions and roles which must already exist at the recovery destination. Before any real recovery, preserve current data, verify the selected object generation and SHA-256, and test restore into an authorized isolated destination with compatible PG17/managed extensions. The custom archive includes a CREATE SCHEMA public entry; the disposable CI target explicitly drops its newly created, empty public schema before restoration. For a managed recovery target that already has public, review a pg_restore TOC list and selectively exclude the conflicting schema-creation entry after confirming dependencies. Do not drop an existing application schema as a shortcut. Never restore over production as a test. See docs/releases/PEDIATRON-1.0-RECOVERY.md.

## Ensaio de recuperação real (sem acesso ao banco de produção)

Execute `bash ops/backup/restore-check.sh PROJECT ACCOUNT OBJECT GENERATION SHA256 SIZE TABLES`
com os metadados do dump selecionado e o total de tabelas esperado no momento do backup.
O job separado `pediatron-restore-check` usa um PostgreSQL 17 descartável apenas com socket Unix
local, não recebe a credencial do banco, valida a geração, CRC32C, tamanho e SHA-256 do objeto,
e restaura o schema public em uma transação. Verifica as tabelas, RLS e a leitura das tabelas
críticas, sem emitir linhas ou valores de pacientes. A permissão de leitura do objeto é
temporária (máximo de uma hora) e removida ao final. O job não é agendado.
O dump e o cluster temporário são descartados ao encerrar o container. A infraestrutura
de backup, o banco de produção e o agendamento não são alterados.
A aprovação requer `RESTORE_ARCHIVE_VERIFIED`, `RESTORE_OK` e execução bem-sucedida.
Não é teste de restauração integral dos schemas gerenciados do Supabase, nem substitui
a validação de permissões, serviços e conexões na recuperação completa.

## Monitoramento de backup (Cloud Monitoring)

Após o primeiro backup real, execute `python3 ops/backup/setup_monitoring.py PROJECT ACCOUNT EMAIL --test`.
A instalação usa autenticação local do gcloud, nenhuma senha do banco e nenhum novo job agendado.
Cria um canal corporativo, um alerta por logs de falhas do job/agendamento e um alerta
PromQL caso não haja execução bem-sucedida em 26 horas, avaliado a cada cinco minutos,
sem reteste adicional (exigência da API para janelas superiores a 25 horas).
A condição PromQL é validada contra a métrica real de execução e um controle negativo
inexistente antes de ser instalada. Se não houver dados suficientes, aguarde a ingestão e reexecute.
O teste de entrega cria uma política isolada, escreve somente um log sintético identificado
e não simula erro no job real. Confirme o recebimento do e-mail de TESTE pelo destinatário;
depois execute o mesmo comando substituindo `--test` por `--cleanup-test`.
O script não altera canais/políticas incompatíveis; em caso de conflito, revise no console.
Confirme se o canal exige verificação e se a entrega foi recebida. Um alerta de execução
não substitui ensaios periódicos de recuperação nem assegura todos os serviços do Supabase.
