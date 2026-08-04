import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

// Express Request ইন্টারফেসে user যোগ করা
declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // ১. Authorization হেডার থেকে টোকেন নেওয়া
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.log("❌ Authorization Header Missing or Invalid");
      res.status(401).json({ success: false, message: "Unauthorized: Token missing" });
      return; // 👈 নিশ্চিত করা হলো যাতে এখান থেকেই কোড থেমে যায়
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      res.status(401).json({ success: false, message: "Unauthorized: Token empty" });
      return;
    }

    // ২. JWT Secret দিয়ে টোকেন ভেরিফাই করা
    // 🛠️ আগে এখানে ভুল করে `process.env.JWT_SECRET` (একটা আলাদা, সেট-না-করা variable) ব্যবহার হচ্ছিল,
    // অথচ auth.service.ts টোকেন সাইন করে `env.JWT_ACCESS_SECRET` দিয়ে — দুইটা না মেলায় প্রতিটা
    // রিকোয়েস্টে "invalid signature" এরর আসছিল। এখন দুই জায়গায়ই একই সিক্রেট ব্যবহার করা হচ্ছে।
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);

    // ৩. req.user-এ ডেকোড করা ডাটা সেট করা
    req.user = decoded;

    // ৪. পরবর্তী মিডলওয়্যার বা কন্ট্রোলারে নিয়ে যাওয়া
    next();
  } catch (error: any) {
    console.error("❌ Auth Middleware Error:", error.message);
    res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
      error: error.message,
    });
    return;
  }
};
