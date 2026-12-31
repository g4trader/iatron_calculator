import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from runtime import backup
from provision_role import pooler_host, SetupInputError, read_ca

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
        subprocess.run(["psql","-X","-v","ON_ERROR_STOP=1","-c",
                        "CREATE ROLE pediatron_backup_reader LOGIN BYPASSRLS PASSWORD 'test-only'; "
                        "GRANT USAGE ON SCHEMA public TO pediatron_backup_reader; "
                        "GRANT SELECT ON ALL TABLES IN SCHEMA public TO pediatron_backup_reader; "
                        "ALTER ROLE pediatron_backup_reader SET default_transaction_read_only=on;"],
                       env=env, check=True, stdout=subprocess.DEVNULL)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"test.dump"
            sha,size = backup.create_dump(path,{**env,"PGUSER":backup.ROLE,"PGPASSWORD":"test-only"})
            self.assertEqual(len(sha),64)
            self.assertGreater(size,0)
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
