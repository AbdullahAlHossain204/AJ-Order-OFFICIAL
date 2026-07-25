import crypto from "crypto";
import { env } from "../config/env";

const ALGORITHM = "aes-256-gcm";

/**
 * .env-এ ENCRYPTION_KEY অবশ্যই ৬৪ ক্যারেক্টারের hex string (৩২ বাইট) হতে হবে।
 * জেনারেট করার কমান্ড: openssl rand -hex 32
 */
function getKey(): Buffer {
  if (!env.ENCRYPTION_KEY || env.ENCRYPTION_KEY.length !== 64) {
    throw new Error(
      "ENCRYPTION_KEY .env-এ সেট নেই বা সঠিক ফরম্যাটে নেই — 'openssl rand -hex 32' দিয়ে জেনারেট করে .env-এ বসান"
    );
  }
  return Buffer.from(env.ENCRYPTION_KEY, "hex");
}

/**
 * প্লেইন টেক্সট (যেমন Steadfast API Key) এনক্রিপ্ট করে একটা সিঙ্গেল স্ট্রিং রিটার্ন করে
 * ফরম্যাট: iv:authTag:cipherText (সবকিছু hex-এ)
 */
export function encrypt(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * encrypt() দিয়ে এনক্রিপ্ট করা স্ট্রিং থেকে আসল প্লেইন টেক্সট ফিরিয়ে আনে
 */
export function decrypt(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted payload format");
  }
  const [ivHex, authTagHex, dataHex] = parts;

  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}