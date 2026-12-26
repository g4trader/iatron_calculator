import { exchangeGoogleFederatedAccessToken, getGoogleCloudAccessToken, getRuntimeOidcToken } from "./google-cloud-auth";

const CLOUD = "https://www.googleapis.com/auth/cloud-platform";
const DRIVE = "https://www.googleapis.com/auth/drive.readonly";
type Destination = { project: string; email: string; provider: string; archiveBucket: string; mediaBucket: string; hlsBucket: string; api: string };
type ObjectRecord = { name: string; size: string; crc32c: string; contentType?: string; cacheControl?: string; contentEncoding?: string; contentDisposition?: string; metadata?: Record<string, string> };

let probe: { expiresAt: number; result: Promise<boolean> } | undefined;

async function getJson<T>(url: string, token?: string, method = "GET"): Promise<T> {
  const response = await fetch(url, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

function normalizeObject(o: ObjectRecord) {
  if (!o.name || !o.crc32c || o.size === undefined) throw new Error("Objeto sem tamanho ou CRC32C");
  return JSON.stringify([String(o.size), o.crc32c, o.contentType ?? "", o.cacheControl ?? "", o.contentEncoding ?? "", o.contentDisposition ?? "", Object.entries(o.metadata ?? {}).sort(([a], [b]) => a.localeCompare(b))]);
}

async function bucketIndex(bucket: string, token: string) {
  const items = new Map<string, string>();
  let pageToken: string | undefined;
  let pages = 0;
  do {
    const url = new URL(`https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o`);
    url.searchParams.set("maxResults", "1000");
    url.searchParams.set("fields", "nextPageToken,items(name,size,crc32c,contentType,cacheControl,contentEncoding,contentDisposition,metadata)");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const data = await getJson<{ items?: ObjectRecord[]; nextPageToken?: string }>(url.toString(), token);
    for (const o of data.items ?? []) items.set(o.name, normalizeObject(o));
    pageToken = data.nextPageToken;
    if (++pages > 100) throw new Error("Limite de paginação atingido");
  } while (pageToken);
  return items;
}

async function compareBuckets(label: string, source: string, dest: string, sourceToken: string, targetToken: string) {
  const [a, b] = await Promise.all([bucketIndex(source, sourceToken), bucketIndex(dest, targetToken)]);
  let differences = 0;
  a.forEach((metadata, name) => { if (b.get(name) !== metadata) differences++; });
  b.forEach((_metadata, name) => { if (!a.has(name)) differences++; });
  console.info("[gcp-cutover]", label, { sourceCount: a.size, targetCount: b.size, differences });
  return differences === 0;
}

function destination(raw: string): Destination {
  const d = JSON.parse(raw) as Destination;
  if (!/^proud-structure-518518-v0$/.test(d.project)
    || d.email !== `iatron-vercel-admin@${d.project}.iam.gserviceaccount.com`
    || d.provider !== "projects/479964933228/locations/global/workloadIdentityPools/vercel-pediatron/providers/vercel"
    || d.api !== "https://iatron-calculator-api-479964933228.us-central1.run.app"
    || ![d.archiveBucket, d.mediaBucket, d.hlsBucket].every(b => /^[a-z0-9-]+$/.test(b) && b.endsWith("-" + d.project))) {
    throw new Error("Configuração de destino inválida");
  }
  return d;
}

async function runPreflight(raw: string) {
  try {
    const d = destination(raw);
    if (process.env.GCP_PROJECT_ID !== "stg1-508713" || process.env.GCP_WIF_PROVIDER) throw new Error("Origem não está mais no projeto legado");
    const oidc = await getRuntimeOidcToken();
    const [sourceToken, target, drive] = await Promise.all([
      getGoogleCloudAccessToken(CLOUD),
      exchangeGoogleFederatedAccessToken(d.provider, d.email, CLOUD, oidc),
      exchangeGoogleFederatedAccessToken(d.provider, d.email, DRIVE, oidc)
    ]);
    const bucketPairs = [
      ["archive", process.env.ARCHIVE_GCS_BUCKET, d.archiveBucket],
      ["media", process.env.MENTORY_VIDEO_BUCKET, d.mediaBucket],
      ["hls", process.env.MENTORY_HLS_BUCKET, d.hlsBucket]
    ] as const;
    const folder = process.env.MENTORY_DRIVE_FOLDER_ID;
    const checks: Array<readonly [string, () => Promise<boolean>]> = [
      ...bucketPairs.map(([label, src, dst]) => [label, () => src ? compareBuckets(label, src, dst, sourceToken, target.accessToken) : Promise.resolve(false)] as const),
      ["firestore", async () => {
        await getJson(`https://firestore.googleapis.com/v1/projects/${d.project}/databases/(default)/documents/iatronRateLimits?pageSize=1&fields=nextPageToken`, target.accessToken);
        return true;
      }],
      ["drive", async () => {
        if (!folder) return false;
        const data = await getJson<{ mimeType?: string }>(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folder)}?fields=mimeType`, drive.accessToken);
        return data.mimeType === "application/vnd.google-apps.folder";
      }],
      ["signing", async () => {
        const result = await fetch(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(d.email)}:signBlob`, {
          method: "POST", headers: { authorization: `Bearer ${target.accessToken}`, "content-type": "application/json" },
          body: JSON.stringify({ payload: Buffer.from("pediatron-infrastructure-preflight").toString("base64") }),
          cache: "no-store", signal: AbortSignal.timeout(15000)
        });
        if (!result.ok) throw new Error(`HTTP ${result.status}`);
        const signed = await result.json() as { signedBlob?: string };
        return Boolean(signed.signedBlob);
      }],
      ["api", async () => (await getJson<{ status?: string }>(d.api + "/health")).status === "ok"]
    ];
    const status = await Promise.all(checks.map(async ([label, run]) => {
      try { return [label, await run()] as const; }
      catch (e) { console.warn("[gcp-cutover]", label, e instanceof Error ? e.message : "unavailable"); return [label, false] as const; }
    }));
    console.info("[gcp-cutover] result", Object.fromEntries(status));
    return status.every(([, ok]) => ok);
  } catch (error) {
    console.warn("[gcp-cutover] authorization", error instanceof Error ? error.message : "unavailable");
    return false;
  }
}

export function getGcpCutoverPreflight() {
  const raw = process.env.GCP_CUTOVER_PREFLIGHT;
  if (!raw || process.env.GCP_WIF_PROVIDER) return Promise.resolve("disabled");
  if (!probe || probe.expiresAt < Date.now()) {
    probe = { expiresAt: Date.now() + 120_000, result: runPreflight(raw) };
  }
  return probe.result.then(ok => ok ? "ready" : "blocked");
}
