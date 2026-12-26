import assert from "node:assert/strict";
import { test } from "node:test";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { exchangeGoogleFederatedAccessToken, getGoogleCloudAccessToken, googleCloudConfigured, signGoogleCloudBlob } from "../lib/google-cloud-auth.ts";

const provider = "projects/123456789/locations/global/workloadIdentityPools/test-pool/providers/test-provider";
const serviceAccount = "test@example.iam.gserviceaccount.com";
const scope = "https://www.googleapis.com/auth/drive.readonly";

test("federation exchanges OIDC with STS then impersonates the service account using only the requested scope", async (t) => {
  const calls = [];
  const expires = new Date(Date.now() + 3600_000).toISOString();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, ...options, body: JSON.parse(options.body) });
    return Response.json(calls.length === 1 ? { access_token: "test-sts-token" } : { accessToken: "test-service-token", expireTime: expires });
  });
  const result = await exchangeGoogleFederatedAccessToken(provider, serviceAccount, scope, "test-oidc");
  assert.equal(result.accessToken, "test-service-token");
  assert.equal(result.expiresAt, Date.parse(expires));
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://sts.googleapis.com/v1/token");
  assert.equal(calls[0].body.audience, "//iam.googleapis.com/" + provider);
  assert.equal(calls[0].body.subjectToken, "test-oidc");
  assert.equal(calls[0].body.grantType, "urn:ietf:params:oauth:grant-type:token-exchange");
  assert.equal(calls[0].headers.authorization, undefined);
  assert.equal(calls[1].url, "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/test%40example.iam.gserviceaccount.com:generateAccessToken");
  assert.deepEqual(calls[1].body.scope, [scope]);
  assert.equal(calls[1].headers.authorization, "Bearer test-sts-token");
});

test("invalid provider and denied federation fail closed without leaking provider response", async (t) => {
  const spy = t.mock.method(globalThis, "fetch", async () => new Response("private provider details", { status: 403 }));
  await assert.rejects(exchangeGoogleFederatedAccessToken("invalid", serviceAccount, scope, "test"), /GCP_WIF_PROVIDER inválido/);
  assert.equal(spy.mock.callCount(), 0);
  await assert.rejects(exchangeGoogleFederatedAccessToken(provider, serviceAccount, scope, "test"), (e) => /HTTP 403/.test(e.message) && !e.message.includes("private provider details"));
  assert.equal(spy.mock.callCount(), 1);
});

test("legacy JWT and signing remain available; WIF configuration needs no private key", async (t) => {
  const old = Object.fromEntries(["GCP_PROJECT_ID", "GCP_SERVICE_ACCOUNT_EMAIL", "GCP_PRIVATE_KEY", "GCP_WIF_PROVIDER", "VERCEL_ENV"].map(k => [k, process.env[k]]));
  t.after(() => { for (const [k, v] of Object.entries(old)) v === undefined ? delete process.env[k] : process.env[k] = v; });
  delete process.env.VERCEL_ENV;
  process.env.GCP_PROJECT_ID = "test-project";
  process.env.GCP_SERVICE_ACCOUNT_EMAIL = serviceAccount;
  delete process.env.GCP_PRIVATE_KEY;
  delete process.env.GCP_WIF_PROVIDER;
  assert.equal(googleCloudConfigured(), false);
  process.env.GCP_WIF_PROVIDER = provider;
  assert.equal(googleCloudConfigured(), true);
  delete process.env.GCP_WIF_PROVIDER;
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  process.env.GCP_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n");
  assert.equal(googleCloudConfigured(), true);
  const signature = await signGoogleCloudBlob("test-payload");
  assert.equal(createVerify("RSA-SHA256").update("test-payload").verify(publicKey, signature, "hex"), true);
  const spy = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://oauth2.googleapis.com/token");
    const assertion = opts.body.get("assertion");
    const [header, body, sig] = assertion.split(".");
    assert.equal(JSON.parse(Buffer.from(body, "base64url")).scope, scope);
    assert.equal(createVerify("RSA-SHA256").update(header + "." + body).verify(publicKey, sig, "base64url"), true);
    return Response.json({ access_token: "legacy-test-token", expires_in: 3600 });
  });
  assert.equal(await getGoogleCloudAccessToken(scope), "legacy-test-token");
  assert.equal(await getGoogleCloudAccessToken(scope), "legacy-test-token");
  assert.equal(spy.mock.callCount(), 1);
});


test("production refuses the legacy key even when it was accidentally configured", async (t) => {
  const keys = ["GCP_PROJECT_ID", "GCP_SERVICE_ACCOUNT_EMAIL", "GCP_PRIVATE_KEY", "GCP_WIF_PROVIDER", "VERCEL_ENV"];
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  t.after(() => { for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : process.env[k] = v; });
  process.env.VERCEL_ENV = "production";
  process.env.GCP_PROJECT_ID = "test-project";
  process.env.GCP_SERVICE_ACCOUNT_EMAIL = serviceAccount;
  process.env.GCP_PRIVATE_KEY = "not-a-valid-key";
  delete process.env.GCP_WIF_PROVIDER;
  assert.equal(googleCloudConfigured(), false);
  await assert.rejects(getGoogleCloudAccessToken(scope), /Credenciais GCP ausentes/);
  await assert.rejects(signGoogleCloudBlob("test-payload"), /Credenciais GCP ausentes/);
  process.env.GCP_WIF_PROVIDER = provider;
  assert.equal(googleCloudConfigured(), true);
});
