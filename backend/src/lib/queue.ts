import { Redis } from "ioredis";

// জিপ দিয়ে রান করা লোকাল রিডিসের সাথে কানেক্ট করছি
export const connection = new Redis("redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
});

connection.on("connect", () => console.log("🎯 Connected to Redis successfully!"));
connection.on("error", (err) => console.error("❌ Redis connection error:", err));