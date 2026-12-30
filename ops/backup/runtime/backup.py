"""Logical application backup. Never logs connection details or database content."""
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import uuid

ROLE = "pediatron_backup_reader"
REQUIRED_TABLES = (
    "User", "License", "mentory_lessons", "mentory_enrollments",
    "mentory_commercial_contracts", "mentory_commercial_receivables",
    "mentory_commercial_service_grants", "mentory_applications",
)

def connection_env(connection, ca_path):
    required = ("host", "port", "user", "password", "database", "ca")
    if not all(connection.get(k) for k in required):
        raise ValueError("Incomplete connection configuration")
    if not re.fullmatch(r"[a-zA-Z0-9.-]+", connection["host"]):
        raise ValueError("Invalid database host")
    if str(connection["port"]) != "5432":
        raise ValueError("Use direct or session pooler connection on port 5432")
    if not (connection["user"] == ROLE or connection["user"].startswith(ROLE + ".")):
        raise ValueError("Dedicated backup role required")
    if "-----BEGIN CERTIFICATE-----" not in connection["ca"]:
        raise ValueError("Missing CA certificate")
    ca_path.write_text(connection["ca"])
    ca_path.chmod(0o600)
    # Do not inherit any libpq configuration from the job environment.
    env = {k: v for k, v in os.environ.items() if not k.startswith("PG")}
    env.pop("BACKUP_CONNECTION", None)
    env.update(PGHOST=connection["host"], PGPORT=str(connection["port"]),
               PGUSER=connection["user"], PGPASSWORD=connection["password"],
               PGDATABASE=connection["database"], PGSSLMODE="verify-full",
               PGSSLROOTCERT=str(ca_path), PGCONNECT_TIMEOUT="20")
    return env

def run_pg(args, env=None):
    result = subprocess.run(args, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=False, text=True, timeout=780)
    if result.returncode:
        # Error messages may contain sensitive data; report only the operation.
        raise RuntimeError(f"{args[0]} failed (exit {result.returncode})")
    return result.stdout

def create_dump(path, env):
    run_pg(["pg_dump", "--format=custom", "--schema=public", "--no-owner",
            "--no-privileges", "--no-password", "--lock-wait-timeout=10s",
            "--file", str(path)], env)
    if not path.is_file() or path.stat().st_size == 0:
        raise RuntimeError("Empty dump")
    toc = run_pg(["pg_restore", "--list", str(path)])
    for table in REQUIRED_TABLES:
        if not re.search(r"(?m)^\d+; \d+ \d+ TABLE DATA public " + re.escape(table) + r"\s", toc):
            raise RuntimeError("Required table missing from dump")
    # Decompress the complete archive without emitting any SQL or accessing a DB.
    run_pg(["pg_restore", "--file=/dev/null", str(path)])
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest(), path.stat().st_size

def main():
    from google.cloud import storage
    connection = json.loads(os.environ.pop("BACKUP_CONNECTION"))
    if connection.get("user") != ROLE + "." + os.environ["EXPECTED_DB_REF"]:
        raise ValueError("Unexpected Supabase project reference")
    if not connection.get("host", "").endswith(".pooler.supabase.com"):
        raise ValueError("Unexpected Supabase host")
    bucket = os.environ["BACKUP_BUCKET"]
    with tempfile.TemporaryDirectory(prefix="pediatron-backup-") as tmp:
        root = Path(tmp)
        env = connection_env(connection, root / "ca.pem")
        # Detect wrong username/server version, including session pooler alias.
        identity = run_pg(["psql", "-X", "-A", "-t", "-w", "-c",
            "SELECT current_user || ':' || current_setting('server_version_num') || ':' || current_setting('transaction_read_only')"],
            env).strip()
        if not re.fullmatch(ROLE + r":17\d{4}:on", identity):
            raise RuntimeError("Unexpected database identity or major version")
        path = root / "database.dump"
        digest, size = create_dump(path, env)
        day = dt.datetime.now(dt.timezone.utc)
        key = f"postgres/public/{day:%Y/%m/%d}/{day:%Y%m%dT%H%M%SZ}-{uuid.uuid4().hex}.dump"
        blob = storage.Client().bucket(bucket).blob(key)
        blob.metadata = {"sha256": digest, "schema": "public", "format": "pg_dump-custom",
                         "pg_major": "17", "created_at": day.isoformat()}
        # Runtime cannot read, overwrite or delete backups. Validate GCS transfer checksum.
        blob.upload_from_filename(str(path), content_type="application/octet-stream",
                                  if_generation_match=0, checksum="crc32c", timeout=120)
        print(f"BACKUP_OK bytes={size} sha256={digest}", flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"BACKUP_FAILED ({type(exc).__name__})", flush=True)
        raise SystemExit(1) from None
