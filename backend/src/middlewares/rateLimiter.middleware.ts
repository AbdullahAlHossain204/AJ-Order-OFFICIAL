import rateLimit from "express-rate-limit";

// ১. গ্লোবাল লিমিটর (প্রতি ১৫ মিনিটে একজন ইউজার সর্বোচ্চ ১০০টি রিকোয়েস্ট করতে পারবে)
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // ১৫ মিনিট
  limit: 100, 
  standardHeaders: "draft-6", // Combined RateLimit headers
  legacyHeaders: false, // X-RateLimit-* headers বন্ধ রাখা
  message: {
    success: false,
    error: "Too many requests from this IP, please try again after 15 minutes.",
  },
});

// ২. অথেন্টিকেশন লিমিটর (লগইন/রেজিস্টারে ব্রুট-ফোর্স ঠেকাতে প্রতি ১৫ মিনিটে সর্বোচ্চ ৫ বার চেষ্টা করা যাবে)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // ১৫ মিনিট
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many login attempts. Please try again after 15 minutes.",
  },
});

// ৩. Regex Parser / Heavy Endpoint Limiter (ReDoS এবং স্প্যাম রুখতে ১ মিনিটে সর্বোচ্চ ১০টি রিকোয়েস্ট)
export const heavyTaskLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // ১ মিনিট
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Heavy request limit reached. Please wait a minute before requesting again.",
  },
});