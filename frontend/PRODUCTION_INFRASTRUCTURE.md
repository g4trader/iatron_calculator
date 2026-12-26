# iatron.PED Production Infrastructure

Este documento define o desenho operacional recomendado para produção e staging. Ele não ativa live mode sozinho; ele descreve a infra-alvo e os comandos seguros.

## Decisão Recomendada

Usar o ambiente Vercel atual como candidato de produção somente depois de corrigir os bloqueadores abaixo, porque ele já está ligado ao domínio final `ped.iatron.com.br` e já possui envs de produção configuradas.

Criar uma réplica explícita para staging em vez de usar o mesmo ambiente como staging permanente.

Motivo: o ambiente atual já mistura domínio final, Production env da Vercel, Stripe test mode/histórico de validação e dados de staging. Promover esse estado sem separar staging cria risco de operar teste e produção no mesmo plano.

## Ambientes

### Production

- Frontend: Vercel project atual `frontend`.
- Domínio: `https://ped.iatron.com.br`.
- Backend clínico: Cloud Run production, serviço recomendado `iatron-calculator-api`.
- Banco: PostgreSQL production dedicado.
- Storage: GCS bucket production privado.
- Rate limit: Firestore production ou Upstash production.
- Stripe: live mode apenas quando a revisão final aprovar.

### Staging

- Frontend: novo Vercel project recomendado `iatron-ped-staging`.
- Domínio recomendado: `https://staging-ped.iatron.com.br` ou subdomínio Vercel fixo.
- Backend clínico: Cloud Run staging recomendado `iatron-calculator-api-staging`.
- Banco: PostgreSQL staging dedicado.
- Storage: GCS bucket staging privado.
- Rate limit: Firestore staging collection separada ou projeto GCP separado.
- Stripe: test mode.

## Bloqueadores Atuais Antes de Produção

1. `/admin/operations` apresenta exceção server-side em sessão autenticada.
   - Suspeita principal: schema/migrations do banco remoto divergente das páginas admin atuais.
   - Ação: aplicar e verificar migrations com `DIRECT_URL` real.

2. Valores sensíveis da Vercel não estão disponíveis localmente via CLI.
   - `vercel env ls` confirma chaves, mas arquivos puxados localmente têm valores vazios.
   - Ação: rodar migrations por GitHub Actions com secrets de environment ou por máquina segura com connection strings reais.

3. Staging ainda não está isolado.
   - Ação: criar Vercel/GCP/Postgres/GCS separados para staging antes de iniciar produção ampla.

4. Cloud Run está em um único serviço.
   - Ação: criar serviço staging separado antes de deployments frequentes.

## Variáveis por Ambiente

### Obrigatórias para iniciar o app

- `IATRON_ENV`
- `DATABASE_URL`
- `DIRECT_URL`
- `AUTH_SECRET`
- `AUTH_URL`
- `NEXTAUTH_URL`
- `NEXT_PUBLIC_API_URL`

### Obrigatórias para admin seguro

- `RATE_LIMIT_PROVIDER=firestore` ou Upstash configurado
- `RATE_LIMIT_ALLOW_MEMORY_FALLBACK=false`
- `GCP_PROJECT_ID`
- `GCP_SERVICE_ACCOUNT_EMAIL`
- `GCP_PRIVATE_KEY`
- `FIRESTORE_DATABASE_ID`
- `RATE_LIMIT_FIRESTORE_COLLECTION`

### Obrigatórias para archive/export/restore

- `ARCHIVE_STORAGE_PROVIDER=gcs`
- `ARCHIVE_GCS_BUCKET`
- `ARCHIVE_GCS_PREFIX`
- `GCP_PROJECT_ID`
- `GCP_SERVICE_ACCOUNT_EMAIL`
- `GCP_PRIVATE_KEY`
- `ADMIN_EXPORT_ALLOW_INLINE_FALLBACK=false` ou ausente

### Obrigatórias para Stripe

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `STRIPE_PRICE_PROFESSIONAL_ANNUAL`

## CI/CD

### Frontend CI

Workflow: `.github/workflows/frontend-ci.yml`

Executa em PR e push para `main`:

- `npm ci`
- `npx prisma validate`
- `npx prisma generate`
- suítes críticas de auth/session/security/commercial/billing/admin
- `npm run build`

### Migrations

Workflow: `.github/workflows/prisma-migrate-deploy.yml`

Manual, por environment GitHub:

- `staging`
- `production`

Produção exige confirmação literal:

```text
APPLY PRODUCTION MIGRATIONS
```

Secrets necessários em cada environment GitHub:

- `DATABASE_URL`
- `DIRECT_URL`

### Backend Cloud Run

Workflow: `.github/workflows/backend-cloud-run-deploy.yml`

Manual, com Workload Identity Federation.

Secrets necessários no environment GitHub:

- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_DEPLOY_SERVICE_ACCOUNT`

Variable necessária:

- `CORS_ORIGINS`

## Setup Staging

1. Criar banco staging dedicado.
2. Criar bucket GCS staging privado.
3. Criar Cloud Run staging:

```bash
gcloud run deploy iatron-calculator-api-staging \
  --source backend \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "CORS_ORIGINS=https://staging-ped.iatron.com.br"
```

4. Criar Vercel project staging e configurar envs staging.
5. Rodar migrations staging pelo workflow manual.
6. Criar/promover usuário ADMIN staging.
7. Validar:

```bash
ADMIN_READINESS_STRICT=true \
ADMIN_STAGING_BASE_URL=https://staging-ped.iatron.com.br \
npm run admin:readiness
```

## Setup Production

1. Corrigir `/admin/operations` em production candidate.
2. Aplicar migrations production pelo workflow manual.
3. Confirmar `/api/health`.
4. Confirmar login admin.
5. Confirmar `/admin`, `/admin/system`, `/admin/operations`, `/admin/exports`, `/admin/archive`, `/admin/retention`.
6. Confirmar storage GCS production.
7. Confirmar rate limit distribuído.
8. Confirmar Stripe live apenas no momento aprovado.
9. Executar readiness estrito contra `https://ped.iatron.com.br`.

## Critério de Produção Estável

- Build remoto Ready.
- Banco com migrations aplicadas.
- Admin sem exceção server-side.
- `/admin/system` sem env crítica missing.
- `/admin/operations` healthy/degraded controlado, nunca crash.
- Archive/export gravando em storage privado.
- Rate limiting distribuído ativo.
- Stripe live/test coerente com o ambiente.
- Rollback documentado.

## Rollback

Frontend:

- Reverter deployment na Vercel para último Ready.

Backend:

```bash
gcloud run services update-traffic iatron-calculator-api \
  --region us-central1 \
  --to-revisions REVISION_NAME=100
```

Banco:

- Não usar `migrate reset`.
- Para migrations aplicadas, rollback deve ser script SQL revisado ou restore de backup.

## Próxima Ação Operacional

Aplicar migrations com `DIRECT_URL` real e reproduzir `/admin/operations` autenticado. Sem isso, produção ampla está bloqueada.


## Migração GCP corporativa — dezembro de 2026

O projeto corporativo de destino é `proud-structure-518518-v0` (479964933228). O projeto `stg1-508713` permanece disponível para recuperação durante a transição. PostgreSQL/Prisma, Stripe e autenticação dos usuários não fazem parte desta migração GCP.

### Configuração de produção após a virada

- `GCP_PROJECT_ID=proud-structure-518518-v0`
- `GCP_SERVICE_ACCOUNT_EMAIL=iatron-vercel-admin@proud-structure-518518-v0.iam.gserviceaccount.com`
- `GCP_WIF_PROVIDER=projects/479964933228/locations/global/workloadIdentityPools/vercel-pediatron/providers/vercel`
- `ARCHIVE_GCS_BUCKET=iatron-admin-archives-proud-structure-518518-v0`
- `MENTORY_VIDEO_BUCKET=iatron-mentory-media-proud-structure-518518-v0`
- `MENTORY_HLS_BUCKET=iatron-mentory-hls-proud-structure-518518-v0`
- `MENTORY_HLS_JOB=projects/proud-structure-518518-v0/locations/southamerica-east1/jobs/mentory-hls-worker`
- `NEXT_PUBLIC_API_URL=https://iatron-calculator-api-479964933228.us-central1.run.app`
- `RATE_LIMIT_PROVIDER=firestore`; `FIRESTORE_DATABASE_ID=(default)`.
- Compartilhar a pasta privada original do Drive com as duas contas de serviço corporativas que acessam vídeos: Vercel e HLS Worker.

Vercel usa o emissor OIDC Team, com escopo de confiança limitado aos IDs do projeto/time e ao ambiente de produção. O código troca o token por uma credencial Google temporária através de STS e IAM Credentials. A assinatura de URLs privadas usa IAM signBlob. A chave JSON legada não é utilizada no modo federado. Após a aceitação, o valor da variável `GCP_PRIVATE_KEY` de produção foi esvaziado na Vercel; o código de produção exige WIF. O modo legado fica restrito a ambientes não produtivos. Deployments antigos e a infraestrutura de origem permanecem preservados para eventual recuperação. Não desabilitar a política corporativa de bloqueio de criação de chaves.

O workflow de backend usa os segredos `GCP_WORKLOAD_IDENTITY_PROVIDER_V2` e `GCP_DEPLOY_SERVICE_ACCOUNT_V2` no ambiente GitHub production. Staging legado permanece inalterado enquanto o projeto anterior existir. Não executar deploy de código da API durante a transferência do container validado.

Validação: `/api/health` em modo federado verifica, sem retornar dados privados, acesso Firestore, três buckets, pasta Drive e assinatura IAM; confirmar também a API clínica, reprodução de HLS e login. Manter o deployment anterior disponível para rollback; não excluir recursos do projeto anterior antes de conferir dependências compartilhadas e definir a janela de retenção.


### Aceitação operacional — 26/12/2026

- Projeto corporativo ativo; API clínica respondeu `/health` com status ok.
- Três imagens de container migradas com digest idêntico; Firestore importou 42 documentos no snapshot inicial.
- Comparação entre os três buckets: archives 0 objetos, media 0 objetos, HLS 542 objetos; sem divergências de tamanho, CRC32C e metadados na verificação executada.
- GitHub Actions: execução `51990647055` validou a federação corporativa e a leitura do serviço Cloud Run (modo validate_only, sem substituir o container migrado).
- Vercel: deployment `dpl_Dem9Ey66gSzFCcawYUjVfnkAfXYC`, commit `af444a0803e8380b37f23ee82498d8889edbc674`, produção `https://www.pediatron.com.br`. Readiness corporativo confirmado e usuário confirmou acesso normal ao sistema.
- Limpeza pós-aceitação: esvaziar a configuração temporária `GCP_CUTOVER_PREFLIGHT`, remover o endpoint de comparação e manter a verificação normal de GCP em `/api/health`.
- Não desativar o projeto de origem, apagar backups nem revogar antigas credenciais antes de revisar dependências e acordar a retenção. A validação do usuário não substitui testes específicos de todos os uploads, reproduções ou fluxos clínicos.
