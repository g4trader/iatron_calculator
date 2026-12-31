"""Configure only Pediatron backup alerting policies in the selected GCP project.
Uses the administrator's existing local gcloud authentication; no DB access.
"""
import argparse
import json
import math
import re
import subprocess
import time
from urllib.parse import urlencode

JOB = "pediatron-db-backup"
SCHEDULER = "pediatron-db-backup-daily"
REGION = "southamerica-east1"
MANAGED = "pediatron_backup"
TEST_LOG = "pediatron-backup-monitor-test"
TEST_MESSAGE = "PEDIATRON_BACKUP_MONITOR_TEST"
METRIC = "run.googleapis.com/job/completed_execution_count"


class SetupError(Exception):
    pass


def gc(project, account, *args):
    result = subprocess.run(["gcloud", *args, "--project=" + project, "--account=" + account,
                             "--quiet"], text=True, stdout=subprocess.PIPE, check=True)
    return result.stdout.strip()


class Monitoring:
    def __init__(self, project, account):
        self.project = project
        self.account = account
        self.root = "https://monitoring.googleapis.com"
        self.parent = "/v3/projects/" + project

    def request(self, path, method="GET", query=None, body=None):
        token = gc(self.project, self.account, "auth", "print-access-token")
        if not re.fullmatch(r"[A-Za-z0-9._~+/=-]+", token):
            raise SetupError("Token local inválido")
        url = self.root + path + ("?" + urlencode(query) if query else "")
        # Bearer token via stdin, not shell, argv, output, local files or history.
        command = ["curl", "--silent", "--show-error", "--max-time", "60", "--config", "-",
                   "--request", method, "--write-out", "\n%{http_code}", url]
        if body is not None:
            command += ["--header", "Content-Type: application/json", "--data-binary", json.dumps(body)]
        response = subprocess.run(command, input='header = "Authorization: Bearer ' + token + '"\n',
                                  text=True, stdout=subprocess.PIPE, check=True).stdout
        payload, code = response.rsplit("\n", 1)
        result = json.loads(payload) if payload else {}
        if not code.startswith("2"):
            message = str(result.get("error", {}).get("message", "API request failed"))
            raise SetupError("Monitoring HTTP " + code + ": " + message[:500])
        return result

    def list(self, collection):
        items = []
        query = {"pageSize": 100}
        while True:
            data = self.request(self.parent + "/" + collection, query=query)
            items.extend(data.get(collection, []))
            if not data.get("nextPageToken"):
                return items
            query["pageToken"] = data["nextPageToken"]

    def promql(self, query):
        result = self.request("/v1/projects/" + self.project + "/location/global/prometheus/api/v1/query",
                              query={"query": query})
        if result.get("status") != "success" or result.get("data", {}).get("resultType") != "vector":
            raise SetupError("Resposta PromQL inesperada")
        return result["data"]["result"]


def selector(project, job=JOB, result=None):
    labels = {
        "monitored_resource": "cloud_run_job",
        "project_id": project, "location": REGION, "job_name": job,
    }
    if result is not None:
        labels["result"] = result
    return "run_googleapis_com:job_completed_execution_count{" + ",".join(
        key + "=" + json.dumps(value) for key, value in labels.items()) + "}"


def count_query(project, result, job=JOB):
    # Monarch interprets distribution/counter/delta metrics using increase;
    # the OR covers an absent time series instead of silently returning no alert.
    return "(sum(increase(" + selector(project, job=job, result=result) + "[26h])) or vector(0))"


def value_of(vector):
    if len(vector) != 1:
        raise SetupError("A consulta de contagem não retornou exatamente uma série")
    value = float(vector[0]["value"][1])
    if not math.isfinite(value):
        raise SetupError("Contagem inválida")
    return value


def preflight(api):
    results = api.promql("sum by (result) (increase(" + selector(api.project) + "[26h]))")
    successful = [(row["metric"].get("result", ""), float(row["value"][1])) for row in results]
    labels = [label for label, value in successful
              if math.isfinite(value) and value > 0 and re.fullmatch(r"(?i)(?:result[_-])?(?:success|succeeded|successful)", label)]
    if len(labels) != 1:
        observed = [(label, value) for label, value in successful if re.fullmatch(r"[A-Za-z0-9_-]{1,60}", label)]
        raise SetupError("Não foi possível confirmar a etiqueta de execução bem-sucedida: " + str(observed))
    label = labels[0]
    healthy = count_query(api.project, label)
    # Prove that the positive and no-series cases behave correctly against the live API.
    if value_of(api.promql(healthy)) <= 0:
        raise SetupError("Nenhuma execução bem-sucedida confirmada nas últimas 26 horas")
    if api.promql(healthy + " <= 0"):
        raise SetupError("Condição de ausência dispararia com o backup atual")
    missing = count_query(api.project, label, job="pediatron-backup-monitor-negative-control")
    if value_of(api.promql(missing)) != 0 or not api.promql(missing + " <= 0"):
        raise SetupError("Controle negativo da detecção de ausência falhou")
    print("MONITOR_QUERY_HEALTHY_AND_MISSING_VERIFIED")
    return label


def base_policy(title, channel, message, kind):
    return {
        "displayName": title,
        "userLabels": {"managed_by": MANAGED, "kind": kind},
        "enabled": True,
        "combiner": "OR",
        "notificationChannels": [channel],
        "documentation": {"mimeType": "text/markdown", "content": message},
    }


def log_policy(title, channel, filter_expr, message, kind):
    policy = base_policy(title, channel, message, kind)
    policy["conditions"] = [{"displayName": "Log correspondente",
                            "conditionMatchedLog": {"filter": filter_expr}}]
    policy["alertStrategy"] = {"notificationRateLimit": {"period": "300s"}, "autoClose": "1800s"}
    return policy


def production_policies(project, channel, success):
    scope = 'resource.labels.project_id="' + project + '"'
    failure_filter = (
        '(' + scope + ' AND resource.type="cloud_run_job" AND '
        'resource.labels.job_name="' + JOB + '" AND resource.labels.location="' + REGION + '" AND '
        '(textPayload:"BACKUP_FAILED" OR severity>=ERROR)) OR '
        '(' + scope + ' AND resource.type="cloud_scheduler_job" AND '
        'resource.labels.job_id="' + SCHEDULER + '" AND resource.labels.location="' + REGION + '" AND severity>=ERROR)'
    )
    failure = log_policy("Pediatron | Falha de backup PostgreSQL", channel, failure_filter,
        "Falha detectada nos logs do job de backup ou do agendamento. "
        "Verifique Cloud Run > Jobs > pediatron-db-backup, Cloud Scheduler e o bucket privado. "
        "Não exponha credenciais nem dados do banco nos registros de suporte.", "failure")
    missing = base_policy("Pediatron | Backup ausente ha 26 horas", channel,
        "Nenhuma execução bem-sucedida do backup foi encontrada nas últimas 26 horas. "
        "O backup é esperado diariamente às 03:00 (America/Sao_Paulo). "
        "Confira a última execução, a existência do objeto e os registros BACKUP_OK.", "missing")
    # GCP lookbacks >25h require a zero retest window and >=5-minute evaluation.
    missing["conditions"] = [{"displayName": "Nenhum backup bem-sucedido em 26h",
        "conditionPrometheusQueryLanguage": {"query": count_query(project, success) + " <= 0",
            "duration": "0s", "evaluationInterval": "300s",
            "labels": {"job_name": JOB, "project_id": project}}}]
    return [failure, missing]


def test_policy(project, channel):
    return log_policy("Pediatron | TESTE de notificacao de backup", channel,
        'resource.type="global" AND resource.labels.project_id="' + project + '" AND '
        'log_id("' + TEST_LOG + '") AND textPayload="' + TEST_MESSAGE + '"',
        "TESTE CONTROLADO de entrega de notificações. Nenhuma falha real do backup ou alteração no banco de produção.",
        "test")


def subset(expected, observed):
    """Return true if server output contains the intended writable configuration."""
    if isinstance(expected, dict):
        return isinstance(observed, dict) and all(
            (k in observed and subset(v, observed[k])) or (k == "duration" and v == "0s" and k not in observed)
            for k, v in expected.items())
    if isinstance(expected, list):
        return isinstance(observed, list) and len(expected) == len(observed) and all(
            subset(a, b) for a, b in zip(expected, observed))
    return expected == observed


def ensure_policy(api, desired):
    policies = api.list("alertPolicies")
    matches = [p for p in policies if p.get("displayName") == desired["displayName"]]
    if len(matches) > 1:
        raise SetupError("Políticas duplicadas: " + desired["displayName"])
    if matches:
        existing = matches[0]
        if existing.get("userLabels", {}).get("managed_by") != MANAGED or not subset(desired, existing):
            raise SetupError("Política existente difere da configuração esperada; não será sobrescrita: " + desired["displayName"])
        print("MONITOR_POLICY_EXISTING", desired["displayName"], existing["name"])
        return existing
    created = api.request(api.parent + "/alertPolicies", method="POST", body=desired)
    if not created.get("name") or not created.get("enabled", False):
        raise SetupError("Criação da política não confirmada")
    print("MONITOR_POLICY_CREATED", desired["displayName"], created["name"])
    return created


def ensure_channel(api, email):
    name = "Pediatron | Operacoes de backup"
    channels = [c for c in api.list("notificationChannels") if c.get("displayName") == name]
    if len(channels) > 1:
        raise SetupError("Canal de monitoramento duplicado")
    if channels:
        channel = channels[0]
        if (channel.get("type") != "email" or channel.get("labels", {}).get("email_address") != email
                or channel.get("enabled") is not True):
            raise SetupError("Canal existente incompatível; não será alterado")
    else:
        channel = api.request(api.parent + "/notificationChannels", method="POST", body={
            "displayName": name, "type": "email", "labels": {"email_address": email},
            "enabled": True, "userLabels": {"managed_by": MANAGED}})
    print("MONITOR_CHANNEL", channel["name"], "enabled=" + str(channel.get("enabled")),
          "verification=" + channel.get("verificationStatus", "NOT_REQUIRED_OR_UNSPECIFIED"))
    if channel.get("verificationStatus") == "UNVERIFIED":
        print("ATENÇÃO: confirme o canal de notificação no Cloud Monitoring antes de considerar a entrega homologada.")
    return channel["name"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("project")
    parser.add_argument("account")
    parser.add_argument("email")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--test", action="store_true", help="Criar política de teste separada e emitir um único log controlado")
    group.add_argument("--cleanup-test", action="store_true", help="Remover apenas política de teste, após confirmar e-mail")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z][a-z0-9-]+", args.project) or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", args.email):
        raise SetupError("Projeto ou e-mail inválido")
    if gc(args.project, args.account, "projects", "describe", args.project, "--format=value(projectId)") != args.project:
        raise SetupError("Projeto GCP inesperado")
    print("Projeto:", args.project, "| Destinatário:", args.email)
    if input("Digite o ID do projeto para confirmar: ").strip() != args.project:
        raise SetupError("Confirmação do projeto não recebida")
    gc(args.project, args.account, "services", "enable", "monitoring.googleapis.com", "logging.googleapis.com")
    api = Monitoring(args.project, args.account)
    if args.cleanup_test:
        for item in api.list("alertPolicies"):
            if item.get("displayName") == "Pediatron | TESTE de notificacao de backup" and item.get("userLabels") == {
                "managed_by": MANAGED, "kind": "test"}:
                api.request("/v3/" + item["name"], method="DELETE")
                print("MONITOR_TEST_POLICY_REMOVED")
        return
    # Install the explicit failure alert even if the metric needs more ingestion time.
    channel = ensure_channel(api, args.email)
    failure = production_policies(args.project, channel, "unused")[0]
    ensure_policy(api, failure)
    success = preflight(api)
    ensure_policy(api, production_policies(args.project, channel, success)[1])
    print("MONITOR_PRODUCTION_POLICIES_READY")
    if args.test:
        ensure_policy(api, test_policy(args.project, channel))
        print("Aguardando propagação da política de TESTE (60 segundos)...", flush=True)
        time.sleep(60)
        gc(args.project, args.account, "logging", "write", TEST_LOG, TEST_MESSAGE,
           "--severity=NOTICE", "--payload-type=text")
        print("MONITOR_TEST_LOG_WRITTEN: confirme o recebimento do e-mail de TESTE; depois execute --cleanup-test")


if __name__ == "__main__":
    try:
        main()
    except (SetupError, subprocess.CalledProcessError, ValueError, KeyError) as exc:
        print("MONITOR_SETUP_FAILED:", str(exc) if isinstance(exc, SetupError) else type(exc).__name__)
        raise SystemExit(1) from None
