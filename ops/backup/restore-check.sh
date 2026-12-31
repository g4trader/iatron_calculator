#!/usr/bin/env bash
# One-time recovery rehearsal on a disposable local PostgreSQL cluster in Cloud Run.
set -euo pipefail
set +x
umask 077
PROJECT="${1:?Usage: restore-check.sh PROJECT ACCOUNT OBJECT GENERATION SHA256 SIZE TABLES}"
ACCOUNT="${2:?Provide GCP account}"
OBJECT="${3:?Provide backup object path}"
GENERATION="${4:?Provide object generation}"
SHA="${5:?Provide expected SHA-256}"
SIZE="${6:?Provide expected size}"
TABLES="${7:?Provide expected table count}"
[[ "$PROJECT" =~ ^[a-z][a-z0-9-]+$ && "$OBJECT" =~ ^postgres/public/[0-9]{4}/[0-9]{2}/[0-9]{2}/[0-9TZ]+-[0-9a-f]{32}\.dump$ && "$GENERATION" =~ ^[1-9][0-9]*$ && "$SHA" =~ ^[0-9a-f]{64}$ && "$SIZE" =~ ^[1-9][0-9]*$ && "$TABLES" =~ ^[1-9][0-9]*$ ]] || { echo "Metadados inválidos"; exit 1; }
REGION=southamerica-east1
HERE="$(cd "$(dirname "$0")" && pwd)"
BUCKET="pediatron-db-backups-$PROJECT"
REPO=pediatron-operations
JOB=pediatron-restore-check
SA="$JOB@$PROJECT.iam.gserviceaccount.com"
gc() { gcloud "$@" --project="$PROJECT" --account="$ACCOUNT" --quiet; }
command -v gcloud >/dev/null
command -v python3 >/dev/null
[[ "$(gc projects describe "$PROJECT" --format='value(projectId)')" == "$PROJECT" ]] || exit 1
echo "Ensaio local no Cloud Run de $PROJECT. Nenhuma conexão ao PostgreSQL de produção."
printf 'Digite o ID do projeto para confirmar: '
read -r confirm
[[ "$confirm" == "$PROJECT" ]] || exit 1

# Check pinned object metadata before resource creation.
TMP="$(mktemp -d)"
GRANTED=0
CONDITION=""
cleanup() {
  local status=$?
  rm -rf "$TMP"
  if [[ "$GRANTED" == 1 ]]; then
    if gc storage buckets remove-iam-policy-binding "gs://$BUCKET" \
      --member="serviceAccount:$SA" --role=roles/storage.objectViewer --condition="$CONDITION" >/dev/null; then
      echo "RESTORE_TEMPORARY_ACCESS_REMOVED"
    else
      echo "ATENÇÃO: revogação não confirmada; condição expira em $EXPIRES." >&2
      status=1
    fi
  fi
  exit "$status"
}
trap cleanup EXIT
gc storage buckets describe "gs://$BUCKET" --raw --format=json > "$TMP/bucket.json"
gc projects describe "$PROJECT" --format='value(projectNumber)' > "$TMP/project-number"
gc storage objects describe "gs://$BUCKET/$OBJECT#$GENERATION" --raw --format=json > "$TMP/object.json"
python3 - "$TMP" "$OBJECT" "$GENERATION" "$SHA" "$SIZE" <<'PY'
import json, pathlib, sys
root = pathlib.Path(sys.argv[1])
bucket = json.loads((root/"bucket.json").read_text())
obj = json.loads((root/"object.json").read_text())
assert str(bucket["projectNumber"]) == (root/"project-number").read_text().strip()
assert bucket["location"].lower() == "southamerica-east1"
assert bucket["iamConfiguration"]["publicAccessPrevention"] == "enforced"
assert bucket["iamConfiguration"]["uniformBucketLevelAccess"]["enabled"] is True
assert obj["name"] == sys.argv[2] and str(obj["generation"]) == sys.argv[3]
assert obj["metadata"]["sha256"] == sys.argv[4] and str(obj["size"]) == sys.argv[5]
assert obj["metadata"]["pg_major"] == "17" and obj["metadata"]["schema"] == "public"
print("RESTORE_TARGET_VERIFIED")
PY
if ! gc iam service-accounts describe "$SA" >/dev/null 2>&1; then
  gc iam service-accounts create "$JOB" --display-name="Pediatron recovery rehearsal"
fi
gc projects get-iam-policy "$PROJECT" --format=json > "$TMP/iam.json"
python3 - "$TMP/iam.json" "$SA" <<'PY'
import json,sys
bindings=json.load(open(sys.argv[1])).get("bindings",[])
assert not any("serviceAccount:"+sys.argv[2] in b.get("members",[]) for b in bindings), "Restore account must not have project-wide roles"
PY
TAG="$(date -u +%Y%m%d%H%M%S)-$(git -C "$HERE" rev-parse --short HEAD)"
IMAGE="$REGION-docker.pkg.dev/$PROJECT/$REPO/postgres-restore-check"
gc builds submit "$HERE/runtime" --region="$REGION" --tag="$IMAGE:$TAG"
DIGEST="$(gc artifacts docker images describe "$IMAGE:$TAG" --format='value(image_summary.digest)')"
[[ "$DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "Image digest not found"; exit 1; }
gc run jobs deploy "$JOB" --region="$REGION" --image="$IMAGE@$DIGEST" \
  --command=/opt/backup-venv/bin/python --args=/opt/restore_check.py \
  --service-account="$SA" --tasks=1 --parallelism=1 --max-retries=0 \
  --cpu=1 --memory=2Gi --task-timeout=900s --clear-secrets \
  --set-env-vars="RESTORE_BUCKET=$BUCKET,RESTORE_OBJECT=$OBJECT,RESTORE_GENERATION=$GENERATION,RESTORE_SHA256=$SHA,RESTORE_SIZE=$SIZE,RESTORE_EXPECTED_TABLES=$TABLES"

# Grant read access only to the named object and only for the next hour.
EXPIRES="$(python3 -c 'from datetime import datetime,timezone,timedelta; print((datetime.now(timezone.utc)+timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))')"
CONDITION="title=restore-$TAG,expression=resource.name == 'projects/_/buckets/$BUCKET/objects/$OBJECT' && request.time < timestamp('$EXPIRES')"
GRANTED=1
gc storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member="serviceAccount:$SA" --role=roles/storage.objectViewer --condition="$CONDITION" >/dev/null
if ! gc run jobs execute "$JOB" --region="$REGION" --wait; then
  gc run jobs logs read "$JOB" --region="$REGION" --limit=30 || true
  exit 1
fi
gc run jobs logs read "$JOB" --region="$REGION" --limit=30
echo "RESTORE_EXECUTION_COMPLETED: confira RESTORE_ARCHIVE_VERIFIED e RESTORE_OK nos logs."
