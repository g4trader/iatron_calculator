import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getGcpCutoverPreflight } from "@/lib/gcp-cutover-preflight";
import { googleWorkloadIdentityConfigured, getGoogleCloudAccessToken, signGoogleCloudBlob } from "@/lib/google-cloud-auth";

export const runtime = "nodejs";

function isPresent(value?: string) {
  return Boolean(value && value.trim().length > 0);
}

// Read-only GCP health probes run on demand, at most once per minute per function instance.
// Never return bucket names, document contents, credentials or provider error bodies.
let gcpProbe: { expires: number; result: Promise<boolean> } | undefined;
async function probeGcp() {
  const project = process.env.GCP_PROJECT_ID?.trim();
  const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim() || "(default)";
  const folder = process.env.MENTORY_DRIVE_FOLDER_ID?.trim();
  const bucketNames = [process.env.ARCHIVE_GCS_BUCKET, process.env.MENTORY_VIDEO_BUCKET, process.env.MENTORY_HLS_BUCKET];
  async function check(url: string, scope?: string) {
    const token = await getGoogleCloudAccessToken(scope);
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    return response.ok;
  }
  const tasks = [
    ["firestore", () => project ? check(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/${encodeURIComponent(databaseId)}/documents/iatronRateLimits?pageSize=1`, "https://www.googleapis.com/auth/datastore") : Promise.resolve(false)],
    ...bucketNames.map((bucket, i) => [["archive", "media", "hls"][i], () => bucket ? check(`https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o?maxResults=1&fields=kind`) : Promise.resolve(false)] as const),
    ["drive", () => folder ? check(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folder)}?fields=id,mimeType`, "https://www.googleapis.com/auth/drive.readonly") : Promise.resolve(false)],
    ["signing", async () => Boolean(await signGoogleCloudBlob("pediatron-infrastructure-readiness"))]
  ] as const;
  const checks = await Promise.all(tasks.map(async ([name, run]) => {
    try { return [name, await run()] as const; }
    catch (error) {
      // The auth helpers expose only status codes, not token or response content.
      console.warn("[gcp-readiness]", name, error instanceof Error ? error.message : "unavailable");
      return [name, false] as const;
    }
  }));
  const ready = checks.every(([, ok]) => ok);
  if (!ready) console.warn("[gcp-readiness]", Object.fromEntries(checks));
  return ready;
}
function currentGcpProbe() {
  if (!gcpProbe || gcpProbe.expires < Date.now()) {
    gcpProbe = { expires: Date.now() + 60_000, result: probeGcp() };
  }
  return gcpProbe.result;
}

export async function GET(request: Request) {
  let database: "connected" | "disconnected" = "disconnected";

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    database = "disconnected";
  }

  const googleConfigured = isPresent(process.env.GOOGLE_CLIENT_ID) && isPresent(process.env.GOOGLE_CLIENT_SECRET);
  const facebookConfigured = isPresent(process.env.FACEBOOK_CLIENT_ID) && isPresent(process.env.FACEBOOK_CLIENT_SECRET);

  const gcp = googleWorkloadIdentityConfigured() ? (await currentGcpProbe() ? "connected" : "disconnected") : "legacy";
  const migration = new URL(request.url).searchParams.get("gcp-preflight") === "1" ? await getGcpCutoverPreflight() : undefined;
  return NextResponse.json({
    migration,
    ok: database === "connected" && isPresent(process.env.AUTH_SECRET) && gcp !== "disconnected",
    gcp,
    database,
    auth: isPresent(process.env.AUTH_SECRET) ? "configured" : "not_configured",
    providers: {
      google: googleConfigured ? "configured" : "not_configured",
      facebook: facebookConfigured ? "configured" : "not_configured"
    },
    timestamp: new Date().toISOString()
  });
}

