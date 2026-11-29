import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
} from "node:crypto";

const ALGO = "aes-256-gcm";
const PREFIX = "v1";

/**
 * Derive a 32-byte key for encrypting runtime AI API keys.
 * Prefer AI_SETTINGS_SECRET in production; never rely on the default outside local dev.
 */
function getEncryptionKey(): Buffer {
  const secret =
    process.env.AI_SETTINGS_SECRET?.trim() ||
    process.env.AI_API_KEY?.trim() ||
    process.env.AI_GATEWAY_API_KEY?.trim() ||
    "nexus-dev-ai-settings-insecure";

  return scryptSync(secret, "nexus-ai-settings-v1", 32);
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    PREFIX,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
}

export function decryptSecret(payload: string): string {
  const [version, ivB64, tagB64, dataB64] = payload.split(":");
  if (version !== PREFIX || !ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted secret payload");
  }

  const decipher = createDecipheriv(
    ALGO,
    getEncryptionKey(),
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

/** Stable fingerprint for comparing keys without storing plaintext. */
export function fingerprintApiKey(key: string): string {
  return createHash("sha256").update(key.trim()).digest("hex").slice(0, 12);
}
