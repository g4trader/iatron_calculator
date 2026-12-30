#!/usr/bin/env bash
# Execute locally as the authorized project administrator. No production data leaves GCP.
set -euo pipefail
set +x
umask 077
PROJECT="${1:?Usage: setup.sh GCP_PROJECT GCP_ACCOUNT SUPABASE_PROJECT_REF}"
ACCOUNT="${2:?Provide GCP account}"
DB_REF="${3:?Provide expected Supabase project reference}"
[[ "$DB_REF" =~ ^[a-z0-9]{20}$ ]] || { echo "Invalid Supabase project reference"; exit 1; }
REGION=southamerica-east1
HERE="$(cd "$(dirname "$0")" && pwd)"
BUCKET="pediatron-db-backups-$PROJECT"
SECRET=pediatron-db-backup-connection
JOB=pediatron-db-backup
SCHED=pediatron-db-backup-daily
REPO=pediatron-operations
RUNTIME="pediatron-db-backup@$PROJECT.iam.gserviceaccount.com"
SCHEDULER="pediatron-backup-scheduler@$PROJECT.iam.gserviceaccount.com"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
gc() { gcloud "$@" --project="$PROJECT" --account="$ACCOUNT" --quiet; }
command -v gcloud >/dev/null
command -v python3 >/dev/null
gc projects describe "$PROJECT" --format='value(projectId)'
printf 'Recursos serão criados somente em %s, em %s.\n' "$PROJECT" "$REGION"
printf 'Backup diário 03:00 BRT; retenção 30 dias + soft delete de 7 dias.\n'
printf 'Digite o ID do projeto para confirmar: '
read -r confirm
[[ "$confirm" == "$PROJECT" ]] || exit 1

gc services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com \
  storage.googleapis.com secretmanager.googleapis.com cloudscheduler.googleapis.com iam.googleapis.com
# Dedicated bucket: do not modify existing app buckets or existing incompatible backup buckets.
cat > "$TMP/lifecycle.json" <<'JSON'
{"rule":[{"action":{"type":"Delete"},"condition":{"age":30}}]}
JSON
if ! gc storage buckets describe "gs://$BUCKET" >/dev/null 2>&1; then
  gc storage buckets create "gs://$BUCKET" --location="$REGION" --default-storage-class=STANDARD \
    --uniform-bucket-level-access --public-access-prevention --soft-delete-duration=7d \
    --lifecycle-file="$TMP/lifecycle.json"
fi
gc storage buckets describe "gs://$BUCKET" --raw --format=json > "$TMP/bucket.json"
gc projects describe "$PROJECT" --format='value(projectNumber)' > "$TMP/project-number"
python3 - "$TMP/bucket.json" "$TMP/project-number" <<'PY'
import json, sys
b = json.load(open(sys.argv[1]))
project = open(sys.argv[2]).read().strip()
# Raw JSON matches the Cloud Storage API.
assert str(b.get("projectNumber")) == project, "Bucket owner mismatch"
assert b.get("location","").lower() == "southamerica-east1", "Bucket location mismatch"
assert b.get("iamConfiguration", {}).get("uniformBucketLevelAccess", {}).get("enabled") is True, "Uniform bucket access required"
assert b.get("iamConfiguration", {}).get("publicAccessPrevention") == "enforced", "Public access prevention required"
rules = b.get("lifecycle", {}).get("rule", [])
assert rules == [{"action":{"type":"Delete"},"condition":{"age":30}}], "Lifecycle policy mismatch"
soft = b.get("softDeletePolicy", {})
assert str(soft.get("retentionDurationSeconds", soft.get("retention_duration_seconds"))) == "604800", "Soft delete mismatch"
PY
for name in pediatron-db-backup pediatron-backup-scheduler; do
  if ! gc iam service-accounts describe "$name@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1; then
    gc iam service-accounts create "$name" --display-name="$name"
  fi
done
gc storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member="serviceAccount:$RUNTIME" --role=roles/storage.objectCreator >/dev/null
if ! gc secrets describe "$SECRET" >/dev/null 2>&1; then
  gc secrets create "$SECRET" --replication-policy=user-managed --locations="$REGION"
fi
gc secrets add-iam-policy-binding "$SECRET" --member="serviceAccount:$RUNTIME" \
  --role=roles/secretmanager.secretAccessor >/dev/null
VERSION="$(gc secrets versions list "$SECRET" --filter='state=ENABLED' --sort-by='~createTime' --limit=1 --format='value(name)')"
if [[ -z "$VERSION" ]]; then
  python3 -m venv "$TMP/venv"
  "$TMP/venv/bin/pip" install --quiet 'psycopg[binary]==3.2.13'
  "$TMP/venv/bin/python" "$HERE/provision_role.py" "$PROJECT" "$ACCOUNT" "$SECRET" "$DB_REF"
  VERSION="$(gc secrets versions list "$SECRET" --filter='state=ENABLED' --sort-by='~createTime' --limit=1 --format='value(name)')"
fi
VERSION="${VERSION##*/}"
[[ "$VERSION" =~ ^[0-9]+$ ]] || { echo "Secret version missing"; exit 1; }
if ! gc artifacts repositories describe "$REPO" --location="$REGION" >/dev/null 2>&1; then
  gc artifacts repositories create "$REPO" --repository-format=docker --location="$REGION"
fi
TAG="$(date -u +%Y%m%d%H%M%S)-$(git -C "$HERE" rev-parse --short HEAD)"
IMAGE="$REGION-docker.pkg.dev/$PROJECT/$REPO/postgres-backup"
gc builds submit "$HERE/runtime" --region="$REGION" --tag="$IMAGE:$TAG"
DIGEST="$(gc artifacts docker images describe "$IMAGE:$TAG" --format='value(image_summary.digest)')"
[[ "$DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "Image digest not found"; exit 1; }
gc run jobs deploy "$JOB" --region="$REGION" --image="$IMAGE@$DIGEST" \
  --service-account="$RUNTIME" --tasks=1 --parallelism=1 --max-retries=0 \
  --cpu=1 --memory=1Gi --task-timeout=900s \
  --set-env-vars="BACKUP_BUCKET=$BUCKET,EXPECTED_DB_REF=$DB_REF" --set-secrets="BACKUP_CONNECTION=$SECRET:$VERSION"
gc run jobs add-iam-policy-binding "$JOB" --region="$REGION" \
  --member="serviceAccount:$SCHEDULER" --role=roles/run.invoker >/dev/null

# First real backup must succeed before scheduling another.
gc run jobs execute "$JOB" --region="$REGION" --wait
gc storage ls "gs://$BUCKET/postgres/public/**" 
if ! gc scheduler jobs describe "$SCHED" --location="$REGION" >/dev/null 2>&1; then
  gc scheduler jobs create http "$SCHED" --location="$REGION" \
    --schedule='0 3 * * *' --time-zone=America/Sao_Paulo \
    --uri="https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/$JOB:run" \
    --http-method=POST --oauth-service-account-email="$SCHEDULER" \
    --oauth-token-scope=https://www.googleapis.com/auth/cloud-platform \
    --headers=Content-Type=application/json --message-body='{}' --max-retry-attempts=0
fi
gc scheduler jobs describe "$SCHED" --location="$REGION" --format='yaml(name,state,schedule,timeZone,httpTarget.uri)'
echo 'BACKUP_INSTALADO: confirme a política do bucket, os logs do job e a próxima execução.'
