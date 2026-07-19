import { Router, Request, Response } from "express";
import { authController } from "../controllers/auth.controller";
import { validate } from "../middlewares/validate.middleware";
import { authenticate } from "../middlewares/auth.middleware";
import { loginSchema, registerSchema } from "../validators/auth.validator";
import { prisma } from "../lib/prisma"; // 👈 প্রিসমা ক্লায়েন্টের সঠিক পাথটি দিন
import { generateAccessToken, generateRefreshToken, hashToken, verifyRefreshToken } from "../utils/token"; // 👈 টোকেন ইউটিলিটির সঠিক পাথটি দিন

const router = Router();

// ১. অ্যাকাউন্ট রেজিস্টার
router.post("/register", validate(registerSchema), authController.register);

// ২. লগইন (এটি সফল হলে ব্রাউজারে httpOnly কুকি সেট হবে)
router.post("/login", validate(loginSchema), authController.login);

// ৩. লগআউট (কুকি ক্লিয়ার এবং ডাটাবেজ সেশন ডিলিট করবে)
router.post("/logout", authController.logout);

// ৪. প্রোফাইল চেক
router.get("/me", authenticate, authController.me);

// 🔄 ৫. REFRESH TOKEN ROTATION & RE-USE DETECTION (নিরাপত্তা গেটওয়ে)
router.post("/refresh", async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({ success: false, error: "Refresh token missing" });
    }

    // ক. রিফ্রেশ টোকেন ভেরিফাই করা
    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
      return res.status(403).json({ success: false, error: "Invalid or expired refresh token" });
    }

    const hashedToken = hashToken(refreshToken);

    // খ. ডাটাবেজে টোকেনটি খোঁজা
    const savedToken = await prisma.refreshToken.findUnique({
      where: { hashedToken },
    });

    // 🚨 RE-USE DETECTION: হ্যাকার বা স্প্যামার পুরনো ব্যবহৃত টোকেন দিলে এটি ট্রিগার হবে
    if (!savedToken || savedToken.revoked || savedToken.expiresAt < new Date()) {
      // এই ইউজারের সমস্ত রিফ্রেশ টোকেন ডিলিট করে সেশন ফোর্স লগআউট করে দেওয়া হবে
      await prisma.refreshToken.deleteMany({
        where: { userId: decoded.userId },
      });

      res.clearCookie("refreshToken");
      return res.status(403).json({
        success: false,
        error: "Security Alert: Refresh token reuse detected! All active sessions revoked.",
      });
    }

    // গ. ROTATION: ব্যবহৃত পুরনো টোকেনটি ডিলিট করে নতুন এক জোড়া তৈরি করা
    await prisma.refreshToken.delete({
      where: { id: savedToken.id },
    });

    const newAccessToken = generateAccessToken(decoded.userId, decoded.email);
    const newRefreshToken = generateRefreshToken(decoded.userId, decoded.email);

    // ঘ. নতুন রিফ্রেশ টোকেনটি হ্যাশ করে ডাটাবেজে সেভ করা
    const newHashedToken = hashToken(newRefreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // ৭ দিন মেয়াদ

    await prisma.refreshToken.create({
      data: {
        userId: decoded.userId,
        hashedToken: newHashedToken,
        expiresAt,
      },
    });

    // ঙ. নতুন কুকি সেট করা
    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      success: true,
      accessToken: newAccessToken,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;