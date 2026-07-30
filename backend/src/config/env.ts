import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/**
 * All environment variables are validated once, at boot time.
 * If any required variable is missing or malformed, the process
 * fails fast with a clear error instead of crashing later at random.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().default("/api/v1"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  JWT_ACCESS_SECRET: z.string().min(16, "JWT_ACCESS_SECRET must be at least 16 characters"),
  JWT_REFRESH_SECRET: z.string().min(16, "JWT_REFRESH_SECRET must be at least 16 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),

  REDIS_URL: z.string().default("redis://localhost:6379"),

  SMS_PROVIDER: z.enum(["BULKSMSBD", "TWILIO_WHATSAPP", "NONE"]).default("NONE"),

  BULKSMSBD_API_KEY: z.string().optional(),
  BULKSMSBD_SENDER_ID: z.string().optional(),

  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_WHATSAPP_FROM: z.string().optional(),

  // 🚚 Base URL সবার জন্য একই থাকে (Steadfast-এর পাবলিক API endpoint)।
  // API Key/Secret Key আর এখানে গ্লোবালভাবে রাখা হচ্ছে না — প্রতিটা শপ নিজের
  // ড্যাশবোর্ডের "Courier Settings" থেকে নিজের credentials যোগ করবে (এনক্রিপ্ট করে DB-তে সেভ হয়)।
  STEADFAST_BASE_URL: z.string().default("https://portal.steadfast.com.bd/api/v1"),

  // 🔐 প্রতিটা শপের নিজস্ব Steadfast credentials ডাটাবেজে এনক্রিপ্ট করে রাখার key
  // জেনারেট করুন: openssl rand -hex 32
  ENCRYPTION_KEY: z.string().optional(),

  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  // 💬 Facebook Messenger / WhatsApp Webhook (Meta Developer App লেভেলে একবারই সেট করা হয়,
  // প্রতিটা শপের নিজস্ব Page/Number "Settings" পেজ থেকে আলাদাভাবে কানেক্ট করে)
  META_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error("❌ Invalid environment variables:");
    // eslint-disable-next-line no-console
    console.error(parsed.error.flatten().fieldErrors);
    process.exit(1);
  }

  return parsed.data;
}

export const env = loadEnv();