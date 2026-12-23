import { mkdir, writeFile } from "node:fs/promises";
import { X509Certificate } from "node:crypto";
const url = "https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt";
const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
if (!response.ok) throw new Error("Could not download the Supabase CA certificate.");
const pem = await response.text();
const certificate = new X509Certificate(pem);
if (!certificate.ca || !certificate.subject.includes("Supabase Root 2021 CA"))
  throw new Error("Unexpected certificate authority.");
await mkdir("server/certs", { recursive: true });
await writeFile("server/certs/supabase-ca.crt", pem, "utf8");
console.log("Saved Supabase's public CA certificate for verified TLS.");
