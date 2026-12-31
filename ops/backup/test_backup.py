import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from runtime import backup, restore_check
from provision_role import pooler_host, SetupInputError, read_ca, scram_verifier, editor_sql, safe_connection_error

class BackupTests(unittest.TestCase):
    def test_pooler_host_accepts_dashboard_template(self):
        ref = "abcdefghijklmnopqrst"
        host = "aws-0-sa-east-1.pooler.supabase.com"
        self.assertEqual(pooler_host(host, ref), host)
        for placeholder in ("[YOUR-PASSWORD]", "[YOUR-DATABASE-PASSWORD]"):
            self.assertEqual(pooler_host(f"postgresql://postgres.{ref}:{placeholder}@{host}:5432/postgres", ref), host)

    def test_pooler_host_rejects_wrong_connections(self):
        ref = "abcdefghijklmnopqrst"
        host = "aws-0-sa-east-1.pooler.supabase.com"
        inputs = ("", "db.example.com", host + ".example.org",
                  f"postgresql://postgres.{ref}:[YOUR-PASSWORD]@{host}:6543/postgres",
                  f"postgresql://postgres.wrong:[YOUR-PASSWORD]@{host}:5432/postgres",
                  f"postgresql://postgres.{ref}:fake-secret@{host}:5432/postgres")
        for value in inputs:
            with self.subTest(value=value):
                with self.assertRaises(SetupInputError) as error:
                    pooler_host(value, ref)
                self.assertNotIn("fake-secret", str(error.exception))

    def test_certificate_path_with_spaces(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "test certificate.cer"
            path.write_text("-----BEGIN CERTIFICATE-----\nTEST")
            for value in (str(path), str(path).replace(" ", "\\ "), '"' + str(path) + '"'):
                with patch("builtins.input", return_value=value):
                    self.assertEqual(read_ca(), (path.resolve(), path.read_text()))

    def test_scram_verifier_and_editor_sql(self):
        password = "test-only-unique-secret"
        verifier = scram_verifier(password, bytes(range(16)))
        self.assertEqual(verifier, scram_verifier(password, bytes(range(16))))
        self.assertNotEqual(verifier, scram_verifier(password, bytes(range(1, 17))))
        statement = editor_sql(verifier)
        self.assertNotIn(password, statement)
        self.assertIn("BEGIN;", statement)
        self.assertIn("COMMIT;", statement)
        self.assertIn("BYPASSRLS", statement)
        self.assertIn("BACKUP_ROLE_CREATED", statement)
        with self.assertRaises(SetupInputError):
            editor_sql("invalid'; DROP ROLE postgres; --")

    def test_safe_connection_diagnostic(self):
        message = "password authentication failed for user with private data"
        self.assertEqual(safe_connection_error(RuntimeError(message)), "AUTENTICACAO_REJEITADA")
        self.assertEqual(safe_connection_error(RuntimeError("certificate verify failed")), "FALHA_TLS")
        self.assertEqual(safe_connection_error(RuntimeError("connection timeout")), "FALHA_CONECTIVIDADE")

    def test_tls_and_pg_env(self):
        connection = dict(host="db.example.com", port=5432, user=backup.ROLE+".test",
                          password="fake", database="postgres",
                          ca="-----BEGIN CERTIFICATE-----\nTEST")
        with tempfile.TemporaryDirectory() as tmp:
            ca = Path(tmp)/"ca.pem"
            with patch.dict(os.environ, {"PGSSLMODE":"disable","PGSERVICE":"bad",
                                          "BACKUP_CONNECTION":"fake"}):
                env = backup.connection_env(connection, ca)
            self.assertEqual(env["PGSSLMODE"],"verify-full")
            self.assertNotIn("PGSERVICE",env)
            self.assertNotIn("BACKUP_CONNECTION",env)
            self.assertEqual(ca.stat().st_mode & 0o777, 0o600)
            for change in ({"user":"postgres"}, {"port":6543}, {"ca":"bad"}):
                with self.assertRaises(ValueError):
                    backup.connection_env({**connection,**change},ca)

    def test_restore_hash_integrity(self):
        import hashlib
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "archive.dump"
            path.write_bytes(b"example")
            digest = hashlib.sha256(b"example").hexdigest()
            restore_check.verify_file(path, 7, digest)
            with self.assertRaises(ValueError):
                restore_check.verify_file(path, 8, digest)
            with self.assertRaises(ValueError):
                restore_check.verify_file(path, 7, "0" * 64)

    def test_missing_table_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"test.dump"
            path.write_bytes(b"test")
            with patch.object(backup, "run_pg", side_effect=["","1; 0 1 TABLE DATA public User postgres"]):
                with self.assertRaisesRegex(RuntimeError,"Required table missing"):
                    backup.create_dump(path,{})

    def test_command_error_redacted(self):
        with patch("subprocess.run", return_value=subprocess.CompletedProcess([],1,stderr="private secret")):
            with self.assertRaisesRegex(RuntimeError, r"^pg_dump failed \(exit 1\)$"):
                backup.run_pg(["pg_dump"])

    @unittest.skipUnless(os.getenv("BACKUP_SYNTHETIC_CI")=="1","requires disposable PostgreSQL 17")
    def test_synthetic_dump_restore(self):
        env = {**os.environ, "PGDATABASE":"postgres"}
        for table in backup.REQUIRED_TABLES:
            subprocess.run(["psql","-X","-v","ON_ERROR_STOP=1","-c",
                f'CREATE TABLE public."{table}" (id integer PRIMARY KEY, value text);'
                f'INSERT INTO public."{table}" VALUES (1,\'synthetic\');'
                f'ALTER TABLE public."{table}" ENABLE ROW LEVEL SECURITY;'], env=env, check=True,
                stdout=subprocess.DEVNULL)
        statement = editor_sql(scram_verifier("test-only"))
        subprocess.run(["psql","-X","-v","ON_ERROR_STOP=1"], env=env, input=statement,
                       text=True, check=True, stdout=subprocess.DEVNULL)
        identity = subprocess.check_output(["psql","-X","-A","-t","-c",
                        "SELECT current_user || ':' || current_setting('transaction_read_only')"],
                       env={**env,"PGUSER":backup.ROLE,"PGPASSWORD":"test-only"},text=True)
        self.assertEqual(identity.strip(),backup.ROLE+":on")
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"test.dump"
            sha,size = backup.create_dump(path,{**env,"PGUSER":backup.ROLE,"PGPASSWORD":"test-only"})
            self.assertEqual(len(sha),64)
            self.assertGreater(size,0)
            root = Path(tmp)/"disposable"
            root.mkdir()
            result = restore_check.restore_archive(path, root, len(backup.REQUIRED_TABLES))
            self.assertEqual(result["tables"],len(backup.REQUIRED_TABLES))
            self.assertEqual(result["rls_tables"],len(backup.REQUIRED_TABLES))
            subprocess.run(["createdb","recovery_ci"],env=env,check=True)
            # Only a newly created, empty, disposable CI database.
            subprocess.run(["psql","-X","-d","recovery_ci","-v","ON_ERROR_STOP=1",
                            "-c","DROP SCHEMA public RESTRICT"],env=env,check=True)
            subprocess.run(["pg_restore","--exit-on-error","--no-owner","--no-privileges",
                            "--dbname=recovery_ci",str(path)],env=env,check=True)
            for table in backup.REQUIRED_TABLES:
                value = subprocess.check_output(["psql","-X","-A","-t","-d","recovery_ci","-c",
                          f'SELECT value FROM public."{table}" WHERE id=1'],env=env,text=True)
                self.assertEqual(value.strip(),"synthetic")

if __name__ == "__main__":
    unittest.main()
