"""Run locally, not in CI. Administrative and generated passwords never enter stdout."""
import base64
import getpass
import hashlib
import hmac
import json
import os
import re
import shlex
import secrets
import subprocess
import sys
from pathlib import Path

ROLE = "pediatron_backup_reader"

class SetupInputError(ValueError):
    """Static, safe-to-display input validation error."""

HOST_PATTERN = r"(?:[a-z0-9-]+\.)+pooler\.supabase\.com"

def pooler_host(raw, db_ref):
    value = raw.strip()
    if re.fullmatch(HOST_PATTERN, value):
        return value
    # The dashboard URI often contains a literal [YOUR-PASSWORD] placeholder.
    # Do not parse or decode its password; the real password is requested separately.
    match = re.fullmatch(
        r"postgres(?:ql)?://postgres\." + re.escape(db_ref) +
        r"(?::(?:\[(?:YOUR-PASSWORD|YOUR-DATABASE-PASSWORD)\])?)?@(" +
        HOST_PATTERN + r"):5432/postgres(?:\?[^#\s]*)?", value
    )
    if match:
        return match.group(1)
    raise SetupInputError(
        "Informe somente o Host do Session pooler (terminado em .pooler.supabase.com) "
        "ou a URI modelo do projeto, sem senha, porta 5432. Não use Direct connection ou Transaction pooler."
    )

def read_pooler_host(db_ref):
    for _ in range(3):
        try:
            return pooler_host(getpass.getpass(
                "Host do Session pooler ou URI modelo sem senha (entrada oculta): "), db_ref)
        except SetupInputError as exc:
            print(str(exc), file=sys.stderr)
    raise SetupInputError("Host não confirmado. Confira Connect > Session pooler no Supabase.")

def read_ca(path_text=None):
    if path_text is None:
        path_text = input("Caminho do certificado CA baixado do Supabase (.cer/.pem): ")
    path_text = path_text.strip()
    if not path_text:
        raise SetupInputError("Informe o caminho do certificado CA salvo no computador.")
    ca_path = Path(path_text).expanduser()
    try:
        if not ca_path.is_file():
            parts = shlex.split(path_text)
            if len(parts) == 1:
                ca_path = Path(parts[0]).expanduser()
        ca_path = ca_path.resolve()
        ca = ca_path.read_text()
    except (OSError, UnicodeError, ValueError):
        raise SetupInputError("Não foi possível abrir o certificado CA. Confira o caminho e o formato PEM.") from None
    if "-----BEGIN CERTIFICATE-----" not in ca:
        raise SetupInputError("Certificado CA inválido. Baixe o certificado PEM nas configurações do banco.")
    return ca_path, ca

def scram_verifier(password, salt=None):
    """PostgreSQL SCRAM-SHA-256 for the generated ASCII token; never log the verifier."""
    salt = secrets.token_bytes(16) if salt is None else salt
    salted = hashlib.pbkdf2_hmac("sha256", password.encode("ascii"), salt, 4096)
    client = hmac.digest(salted, b"Client Key", "sha256")
    stored = hashlib.sha256(client).digest()
    server = hmac.digest(salted, b"Server Key", "sha256")
    b64 = lambda value: base64.b64encode(value).decode("ascii")
    return f"SCRAM-SHA-256$4096:{b64(salt)}${b64(stored)}:{b64(server)}"

def editor_sql(verifier):
    if not re.fullmatch(r"SCRAM-SHA-256\$4096:[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+", verifier):
        raise SetupInputError("Verificador SCRAM inválido.")
    return f"""BEGIN;
DO $guard$
BEGIN
    IF current_user <> 'postgres' OR current_database() <> 'postgres'
       OR current_setting('server_version_num')::int / 10000 <> 17 THEN
        RAISE EXCEPTION 'Banco ou papel administrativo inesperado';
    END IF;
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = '{ROLE}') THEN
        RAISE EXCEPTION 'Papel de backup existente; inspecione antes de retomar';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relkind IN ('r','p','S'))
       OR EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relkind IN ('r','p','S')
        AND pg_get_userbyid(c.relowner) <> 'postgres') THEN
        RAISE EXCEPTION 'Proprietários inesperados no schema public';
    END IF;
END;
$guard$;
CREATE ROLE {ROLE} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD '{verifier}';
GRANT CONNECT ON DATABASE postgres TO {ROLE};
GRANT USAGE ON SCHEMA public TO {ROLE};
GRANT SELECT ON ALL TABLES IN SCHEMA public TO {ROLE};
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO {ROLE};
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON TABLES TO {ROLE};
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON SEQUENCES TO {ROLE};
ALTER ROLE {ROLE} SET default_transaction_read_only = on;
DO $check$
BEGIN
    IF has_schema_privilege('{ROLE}', 'public', 'CREATE')
       OR has_database_privilege('{ROLE}', current_database(), 'CREATE') THEN
        RAISE EXCEPTION 'Papel herdaria CREATE';
    END IF;
    IF EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p')
      AND (NOT has_table_privilege('{ROLE}',c.oid,'SELECT')
       OR has_table_privilege('{ROLE}',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'))) THEN
        RAISE EXCEPTION 'Permissões de tabela inesperadas';
    END IF;
END;
$check$;
COMMIT;
SELECT 'BACKUP_ROLE_CREATED' AS status;
"""

def provision_in_editor(db_ref, password):
    if sys.platform != "darwin":
        raise SetupInputError("Este modo usa o clipboard local do macOS.")
    statement = editor_sql(scram_verifier(password))
    print("Abra o SQL Editor do projeto Supabase correto:")
    print(f"https://supabase.com/dashboard/project/{db_ref}/sql/new")
    print("A consulta cria somente o papel de backup. Nenhuma senha administrativa é necessária.")
    subprocess.run(["/usr/bin/pbcopy"], input=statement.encode(), check=True)
    try:
        print("SQL copiado para o clipboard. Cole em uma consulta nova, confira o projeto e clique Run.")
        print("Aguarde BACKUP_ROLE_CREATED, e mantenha este terminal aberto.")
        answer = input("Digite SQL_EXECUTADO somente após sucesso no SQL Editor: ").strip()
        if answer != "SQL_EXECUTADO":
            raise SetupInputError("Execução não confirmada. Inspecione o papel antes de retomar.")
    finally:
        # Clear only the generated SQL; don't erase somebody else's later clipboard content.
        current = subprocess.run(["/usr/bin/pbpaste"], capture_output=True, check=False)
        if current.returncode == 0 and current.stdout == statement.encode():
            subprocess.run(["/usr/bin/pbcopy"], input=b"", check=False)

def safe_connection_error(exc):
    message = str(exc).lower()
    if "password authentication failed" in message or "authentication credentials are invalid" in message:
        return "AUTENTICACAO_REJEITADA"
    if "tenant" in message and "not found" in message:
        return "HOST_OU_USUARIO_NAO_ENCONTRADO"
    if "circuit breaker" in message or "too many authentication" in message:
        return "LIMITE_TEMPORARIO_AUTENTICACAO"
    if "certificate" in message or "ssl" in message or "tls" in message:
        return "FALHA_TLS"
    if "timeout" in message or "timed out" in message or "connection refused" in message or "could not translate host" in message:
        return "FALHA_CONECTIVIDADE"
    return "FALHA_CONEXAO_NAO_CLASSIFICADA"

def main(project, account, secret, db_ref):
    import psycopg
    from psycopg import sql
    print("No painel do projeto Supabase, abra Connect > Session pooler (porta 5432).")
    mode = os.environ.get("PEDIATRON_BACKUP_PROVISION_MODE", "password")
    if mode not in ("password", "sql-editor"):
        raise SetupInputError("Modo de provisionamento desconhecido.")
    if mode == "password":
        print("A senha será solicitada separadamente, sem caracteres visíveis e sem codificação de URL.")
    configured_host = os.environ.get("PEDIATRON_BACKUP_HOST")
    host = pooler_host(configured_host, db_ref) if configured_host is not None else read_pooler_host(db_ref)
    owner_user = "postgres." + db_ref
    database = "postgres"
    owner_password = None
    if mode == "password":
        owner_password = getpass.getpass("Senha atual do banco PostgreSQL (não a senha do login Supabase): ")
        if not owner_password or owner_password in ("[YOUR-PASSWORD]", "[YOUR-DATABASE-PASSWORD]", "YOUR-PASSWORD", "YOUR-DATABASE-PASSWORD"):
            raise SetupInputError("Informe a senha atual real do banco. Não redefina a senha em produção para executar este script.")
    ca_path, ca = read_ca(os.environ.get("PEDIATRON_BACKUP_CA_PATH"))
    connection = dict(host=host, port=5432, dbname=database,
                      user=owner_user, password=owner_password,
                      sslmode="verify-full", sslrootcert=str(ca_path), connect_timeout=20)
    password = secrets.token_urlsafe(48)
    if mode == "sql-editor":
        provision_in_editor(db_ref, password)
    else:
        print("Verificando conexão TLS e provisionando a conta exclusiva de leitura...")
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
                    raise SetupInputError("O papel de backup já existe e nenhuma nova credencial será criada automaticamente. Inspecione o papel e a versão do Secret Manager antes de retomar.")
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
    print("Papel criado; validando a conexão exclusiva de backup...")
    user = ROLE + owner_user[len("postgres"):]
    with psycopg.connect(**{**connection, "user": user, "password": password}) as check:
        with check.cursor() as cur:
            cur.execute("SELECT current_user, current_setting('transaction_read_only')")
            if cur.fetchone() != (ROLE, "on"):
                raise RuntimeError("Backup account identity/read-only check failed")
    payload = json.dumps(dict(host=host, port=5432, database=database,
                              user=user, password=password, ca=ca)).encode()
    subprocess.run(["gcloud", "secrets", "versions", "add", secret, "--data-file=-",
                    "--project="+project, "--account="+account, "--quiet"],
                   input=payload, check=True)
    print("Credencial exclusiva registrada no Secret Manager.")

if __name__ == "__main__":
    try:
        main(*sys.argv[1:])
    except SetupInputError as exc:
        print("Provisionamento interrompido:", str(exc), file=sys.stderr)
        sys.exit(1)
    except Exception as exc:
        detail = safe_connection_error(exc) if type(exc).__name__ == "OperationalError" else type(exc).__name__
        print("Provisionamento da credencial interrompido:", detail,
              "(não utilize credencial administrativa como alternativa).", file=sys.stderr)
        sys.exit(1)
