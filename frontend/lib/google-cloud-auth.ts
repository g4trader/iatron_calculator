import { createSign } from "node:crypto";

const CLOUD_PLATFORM = "https://www.googleapis.com/auth/cloud-platform";
type TokenCache = { accessToken: string; expiresAt: number };
const globalForGoogleAuth = globalThis as unknown as {
  __iatronGoogleTokenV2?: Record<string, TokenCache>;
};

function base64Url(input: Buffer | string) {
  return Buffer.from(input).toString("base64url");
}

function googlePrivateKey() {
  // Corporate production must use workload identity, never a static private key.
  if (process.env.VERCEL_ENV === "production") return undefined;
  return process.env.GCP_PRIVATE_KEY?.replace(/\\n/g, "\n");
}

export function googleWorkloadIdentityConfigured() {
  return Boolean(process.env.GCP_WIF_PROVIDER?.trim());
}

export function googleCloudConfigured() {
  return Boolean(process.env.GCP_PROJECT_ID?.trim() && process.env.GCP_SERVICE_ACCOUNT_EMAIL?.trim()
    && (googleWorkloadIdentityConfigured() || googlePrivateKey()));
}

function credentialsUrl(email: string, method: "generateAccessToken" | "signBlob") {
  return `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(email)}:${method}`;
}

async function postJson<T>(url: string, body: unknown, failure: string, accessToken?: string): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });
  // Do not include provider response bodies: they can contain credential details.
  if (!response.ok) throw new Error(`${failure}: HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

// Vercel Functions inject a short-lived, signed OIDC JWT in each request.
// Never read a production build token or fall back to a legacy key if WIF was selected.
async function getRuntimeOidcToken() {
  const { headers } = await import("next/headers");
  const token = (await headers()).get("x-vercel-oidc-token")?.trim();
  if (!token) throw new Error("Token OIDC da Vercel indisponível nesta execução.");
  return token;
}

export async function exchangeGoogleFederatedAccessToken(provider: string, email: string, scope: string, oidcToken: string): Promise<TokenCache> {
  if (!/^projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(provider)) {
    throw new Error("GCP_WIF_PROVIDER inválido.");
  }
  const sts = await postJson<{ access_token?: string }>("https://sts.googleapis.com/v1/token", {
    audience: `//iam.googleapis.com/${provider}`,
    grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
    requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
    scope: CLOUD_PLATFORM,
    subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
    subjectToken: oidcToken
  }, "Falha na federação GCP");
  if (!sts.access_token) throw new Error("GCP STS não retornou access_token.");

  const impersonated = await postJson<{ accessToken?: string; expireTime?: string }>(
    credentialsUrl(email, "generateAccessToken"),
    { scope: [scope], lifetime: "3600s" },
    "Falha ao obter credencial temporária GCP",
    sts.access_token
  );
  const expiresAt = Date.parse(impersonated.expireTime ?? "");
  if (!impersonated.accessToken || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    throw new Error("Credencial temporária GCP inválida.");
  }
  return { accessToken: impersonated.accessToken, expiresAt };
}

async function legacyAccessToken(email: string, scope: string, privateKey: string): Promise<TokenCache> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claims = { iss: email, scope, aud: "https://oauth2.googleapis.com/token", exp: now + 3600, iat: now };
  const unsignedJwt = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claims))}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const assertion = `${unsignedJwt}.${signer.sign(privateKey, "base64url")}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Falha ao autenticar no GCP: HTTP ${response.status}`);
  const payload = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!payload.access_token) throw new Error("GCP não retornou access_token.");
  return { accessToken: payload.access_token, expiresAt: Date.now() + Number(payload.expires_in ?? 3600) * 1000 };
}

export async function getGoogleCloudAccessToken(scope = CLOUD_PLATFORM) {
  const project = process.env.GCP_PROJECT_ID?.trim();
  const email = process.env.GCP_SERVICE_ACCOUNT_EMAIL?.trim();
  const provider = process.env.GCP_WIF_PROVIDER?.trim();
  if (!project || !email || (!provider && !googlePrivateKey())) {
    throw new Error("Credenciais GCP ausentes para operação administrativa.");
  }
  const cache = (globalForGoogleAuth.__iatronGoogleTokenV2 ??= {});
  const key = JSON.stringify([project, email, provider || "legacy", scope]);
  const cached = cache[key];
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.accessToken;

  cache[key] = provider
    ? await exchangeGoogleFederatedAccessToken(provider, email, scope, await getRuntimeOidcToken())
    : await legacyAccessToken(email, scope, googlePrivateKey()!);
  return cache[key].accessToken;
}

export async function signGoogleCloudBlob(payload: string) {
  const email = process.env.GCP_SERVICE_ACCOUNT_EMAIL?.trim();
  if (!email) throw new Error("Conta de serviço GCP ausente.");
  if (!googleWorkloadIdentityConfigured()) {
    const privateKey = googlePrivateKey();
    if (!privateKey) throw new Error("Credenciais GCP ausentes para assinatura.");
    return createSign("RSA-SHA256").update(payload).sign(privateKey, "hex");
  }
  const token = await getGoogleCloudAccessToken();
  const signed = await postJson<{ signedBlob?: string }>(
    credentialsUrl(email, "signBlob"),
    { payload: Buffer.from(payload, "utf8").toString("base64") },
    "Falha ao assinar com IAM Credentials",
    token
  );
  if (!signed.signedBlob) throw new Error("IAM Credentials não retornou assinatura.");
  return Buffer.from(signed.signedBlob, "base64").toString("hex");
}
