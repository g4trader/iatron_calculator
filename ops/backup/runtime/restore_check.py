"""Restore a pinned GCS archive into a disposable local PostgreSQL 17 cluster.

No source database credentials, network database connections or row-level logs.
"""
import hashlib
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time

if __package__:
    from .backup import REQUIRED_TABLES
else:
    from backup import REQUIRED_TABLES


def verify_file(path, expected_size, expected_sha):
    if path.stat().st_size != expected_size:
        raise ValueError("Archive size mismatch")
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if digest != expected_sha:
        raise ValueError("Archive SHA-256 mismatch")


def run(args, env, stage, timeout=600):
    result = subprocess.run(args, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, text=True, timeout=timeout)
    if result.returncode:
        # PostgreSQL errors can embed actual row values: never print stderr.
        raise RuntimeError(stage)
    return result.stdout.strip()


def restore_archive(path, root, expected_tables):
    start = time.monotonic()
    # No libpq config can point this job at a remote database.
    env = {k: v for k, v in os.environ.items() if not k.startswith("PG")}
    env.pop("BACKUP_CONNECTION", None)
    data, socket = root / "pgdata", root / "socket"
    socket.mkdir(mode=0o700)
    env.update(PGHOST=str(socket), PGPORT="55432", PGUSER="postgres",
               PGDATABASE="postgres", PGSSLMODE="disable")
    def pg(args, stage, timeout=600):
        print(f"RESTORE_STAGE {stage}", flush=True)
        return run(args, env, stage, timeout)
    toc = pg(["pg_restore", "--list", str(path)], "archive_toc")
    for table in REQUIRED_TABLES:
        if not re.search(r"(?m)^\d+; \d+ \d+ TABLE DATA public " + re.escape(table) + r"\s", toc):
            raise ValueError("Required table missing from archive")
    pg(["initdb", "-D", str(data), "-U", "postgres", "--auth-local=trust",
        "--auth-host=reject", "--no-instructions"], "init_local_cluster", 90)
    started = False
    try:
        pg(["pg_ctl", "-D", str(data), "-l", str(root / "postgres.log"),
            "-o", f"-c listen_addresses='' -c unix_socket_directories={socket} -p 55432",
            "-w", "-t", "60", "start"], "start_local_cluster", 90)
        started = True
        sql = ["psql", "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-w",
               "--host", str(socket), "--port", "55432", "--username", "postgres"]
        identity = pg(sql + ["--dbname=postgres", "-c",
            "SELECT current_user || ':' || current_setting('server_version_num') || ':' || (inet_server_addr() IS NULL)::text"],
            "verify_local_identity")
        if not re.fullmatch(r"postgres:17\d{4}:true", identity):
            raise ValueError("Not local PostgreSQL 17")
        pg(sql + ["--dbname=postgres", "-c", "CREATE DATABASE pediatron_rehearsal"], "create_disposable_db")
        # Supabase extensions observed in the source. No managed vault/auth data is in this dump.
        pg(sql + ["--dbname=pediatron_rehearsal", "-c",
            "DROP SCHEMA public RESTRICT; CREATE SCHEMA extensions; "
            "CREATE EXTENSION pgcrypto WITH SCHEMA extensions; "
            'CREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions; '
            "CREATE EXTENSION pg_stat_statements WITH SCHEMA extensions;"],
            "prepare_disposable_schema")
        pg(["pg_restore", "--host", str(socket), "--port", "55432", "--username", "postgres",
            "--dbname=pediatron_rehearsal", "--exit-on-error", "--single-transaction",
            "--no-owner", "--no-privileges", str(path)], "restore_transaction")
        query = "SELECT count(*) || ':' || count(*) FILTER (WHERE relrowsecurity) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p')"
        counts = pg(sql + ["--dbname=pediatron_rehearsal", "-c", query], "validate_schema")
        if counts != f"{expected_tables}:{expected_tables}":
            raise ValueError("Table or RLS count mismatch")
        # Required tables are queried, not just listed; emit only total and counts of checks.
        for table in REQUIRED_TABLES:
            row_count = run(sql + ["--dbname=pediatron_rehearsal", "-c",
                f'SELECT count(*) FROM public."{table}"'], env, "validate_required_table")
            if not row_count.isdecimal():
                raise ValueError("Invalid table count")
        return {"tables": expected_tables, "rls_tables": expected_tables,
                "required_tables": len(REQUIRED_TABLES), "seconds": round(time.monotonic() - start, 2)}
    finally:
        if started:
            pg(["pg_ctl", "-D", str(data), "-m", "fast", "-w", "stop"], "stop_local_cluster", 90)


def main():
    from google.cloud import storage
    from google.api_core.exceptions import Forbidden
    if os.environ.get("BACKUP_CONNECTION"):
        raise ValueError("Production DB credential not permitted")
    bucket = os.environ["RESTORE_BUCKET"]
    name = os.environ["RESTORE_OBJECT"]
    generation = int(os.environ["RESTORE_GENERATION"])
    expected_sha = os.environ["RESTORE_SHA256"]
    expected_size = int(os.environ["RESTORE_SIZE"])
    expected_tables = int(os.environ["RESTORE_EXPECTED_TABLES"])
    if not re.fullmatch(r"pediatron-db-backups-[a-z0-9-]+", bucket):
        raise ValueError("Unexpected source bucket")
    if not re.fullmatch(r"postgres/public/\d{4}/\d{2}/\d{2}/[0-9TZ]+-[0-9a-f]{32}\.dump", name):
        raise ValueError("Unexpected backup object")
    if not re.fullmatch(r"[0-9a-f]{64}", expected_sha) or generation <= 0 or expected_size <= 0 or expected_tables <= 0:
        raise ValueError("Invalid expected metadata")
    with tempfile.TemporaryDirectory(prefix="restore-check-") as scratch:
        root = Path(scratch)
        path = root / "database.dump"
        blob = storage.Client().bucket(bucket).blob(name, generation=generation)
        for attempt in range(20):
            try:
                blob.reload(if_generation_match=generation, timeout=30)
                break
            except Forbidden:
                if attempt == 19:
                    raise
                time.sleep(6)
        if (int(blob.size) != expected_size or (blob.metadata or {}).get("sha256") != expected_sha
                or (blob.metadata or {}).get("pg_major") != "17"
                or (blob.metadata or {}).get("schema") != "public"):
            raise ValueError("GCS metadata mismatch")
        blob.download_to_filename(str(path), if_generation_match=generation,
                                  checksum="crc32c", timeout=120)
        verify_file(path, expected_size, expected_sha)
        print(f"RESTORE_ARCHIVE_VERIFIED bytes={expected_size} sha256={expected_sha}", flush=True)
        result = restore_archive(path, root, expected_tables)
        print("RESTORE_OK " + " ".join(f"{k}={v}" for k, v in result.items()), flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Only stage names authored by this script, not the database's messages.
        print(f"RESTORE_FAILED ({type(exc).__name__})", flush=True)
        raise SystemExit(1) from None
