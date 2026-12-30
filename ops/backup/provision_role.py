"""Run locally, not in CI. Admin URL and generated password never enter stdout."""
import getpass
import json
import secrets
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROLE = "pediatron_backup_reader"

def main(project, account, secret, db_ref):
    import psycopg
    from psycopg import sql
    owner = urlsplit(getpass.getpass("URL PostgreSQL administrativa (session pooler 5432): "))
    if owner.scheme not in ("postgres", "postgresql") or not owner.hostname or owner.port != 5432:
        raise ValueError("Use connection URL for session pooler, port 5432")
    owner_user = unquote(owner.username or "")
    if owner_user != "postgres." + db_ref or not owner.password or not owner.hostname.endswith(".pooler.supabase.com"):
        raise ValueError("Unexpected Supabase project/session pooler")
    database = unquote(owner.path.lstrip("/"))
    ca_path = Path(input("Caminho do certificado CA do banco (arquivo PEM): ").strip()).expanduser().resolve()
    ca = ca_path.read_text()
    if "-----BEGIN CERTIFICATE-----" not in ca:
        raise ValueError("Invalid CA certificate")
    connection = dict(host=owner.hostname, port=5432, dbname=database,
                      user=owner_user, password=unquote(owner.password),
                      sslmode="verify-full", sslrootcert=str(ca_path), connect_timeout=20)
    password = secrets.token_urlsafe(48)
    # The role name is fixed and scoped to SELECT on application tables.
    # A failure rolls back all role/grant changes and no secret is emitted.
    with psycopg.connect(**connection) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT current_user, current_setting('server_version_num')::int")
            username, version = cur.fetchone()
            if username != "postgres" or version // 10000 != 17:
                raise RuntimeError("Unexpected PostgreSQL instance")
            cur.execute("SELECT 1 FROM pg_roles WHERE rolname=%s", (ROLE,))
            if cur.fetchone():
                raise RuntimeError("Role already exists; inspect it before rotating credentials")
            cur.execute("SELECT DISTINCT pg_get_userbyid(relowner) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND relkind IN ('r','p','S')")
            owners = {row[0] for row in cur}
            if owners != {"postgres"}:
                raise RuntimeError("Unexpected table owner; inspect default privileges")
            # psycopg produces a SCRAM verifier locally; raw password never enters SQL.
            verifier = conn.pgconn.encrypt_password(password.encode(), ROLE.encode(), b"scram-sha-256").decode()
            role = sql.Identifier(ROLE)
            cur.execute(sql.SQL("CREATE ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD {}").format(role, sql.Literal(verifier)))
            cur.execute(sql.SQL("GRANT CONNECT ON DATABASE {} TO {}").format(sql.Identifier(database), role))
            cur.execute(sql.SQL("GRANT USAGE ON SCHEMA public TO {}").format(role))
            cur.execute(sql.SQL("GRANT SELECT ON ALL TABLES IN SCHEMA public TO {}").format(role))
            cur.execute(sql.SQL("GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO {}").format(role))
            cur.execute(sql.SQL("ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON TABLES TO {}").format(role))
            cur.execute(sql.SQL("ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON SEQUENCES TO {}").format(role))
            cur.execute(sql.SQL("ALTER ROLE {} SET default_transaction_read_only = on").format(role))
            cur.execute("SELECT has_schema_privilege(%s, 'public', 'CREATE'), has_database_privilege(%s, current_database(), 'CREATE')", (ROLE, ROLE))
            if any(cur.fetchone()):
                raise RuntimeError("Backup role would inherit CREATE privileges")
            cur.execute("""SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
              WHERE n.nspname='public' AND c.relkind IN ('r','p')
              AND (NOT has_table_privilege(%s,c.oid,'SELECT') OR has_table_privilege(%s,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'))""", (ROLE, ROLE))
            if cur.fetchone()[0]:
                raise RuntimeError("Backup role does not meet table access restrictions")
    user = ROLE + owner_user[len("postgres"):]
    with psycopg.connect(**{**connection, "user": user, "password": password}) as check:
        with check.cursor() as cur:
            cur.execute("SELECT current_user, current_setting('transaction_read_only')")
            if cur.fetchone() != (ROLE, "on"):
                raise RuntimeError("Backup account identity/read-only check failed")
    payload = json.dumps(dict(host=owner.hostname, port=5432, database=database,
                              user=user, password=password, ca=ca)).encode()
    subprocess.run(["gcloud", "secrets", "versions", "add", secret, "--data-file=-",
                    "--project="+project, "--account="+account, "--quiet"],
                   input=payload, check=True)
    print("Credencial exclusiva registrada no Secret Manager.")

if __name__ == "__main__":
    try:
        main(*sys.argv[1:])
    except Exception as exc:
        print("Provisionamento da credencial interrompido:", type(exc).__name__,
              "(não utilize credencial administrativa como alternativa).", file=sys.stderr)
        sys.exit(1)
