import { Request, Response } from "express";
import { authService } from "../services/auth.service";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiResponse } from "../utils/apiResponse";
import { AppError } from "../utils/AppError";
import { LoginSchema, RegisterSchema } from "../validators/auth.validator";
import { generateAccessToken, generateRefreshToken, hashToken } from "../utils/token";
import { prisma } from "../lib/prisma"; // 👈 নিশ্চিত করুন প্রিসমা ক্লায়েন্টের সঠিক পাথটি দেওয়া আছে

export class AuthController {
  // 1. REGISTER ACCOUNT
  register = asyncHandler(async (req: Request, res: Response) => {
    const input = req.body as RegisterSchema;
    const result = await authService.register(input);
    return ApiResponse.created(res, result, "Account created successfully");
  });

  // 2. LOGIN (With Secure Refresh Token Cookie & DB Hashing)
  login = asyncHandler(async (req: Request, res: Response) => {
    const input = req.body as LoginSchema;
    
    // সার্ভিস লেভেল থেকে লগইন ভ্যালিডেশন এবং ইউজার ডাটা নিয়ে আসা
    const result = await authService.login(input);
    const user = result.user; // আশা করছি সার্ভিস লেভেল রিটার্নড অবজেক্টে user ডাটা আছে

    if (!user || !user.id) {
      throw AppError.internal("User details missing during login");
    }

    // 🎯 ক. এক জোড়া নতুন Access ও Refresh Token তৈরি করা
    const accessToken = generateAccessToken(user.id, user.email);
    const refreshToken = generateRefreshToken(user.id, user.email);

    // 🎯 খ. Refresh Token টি হ্যাশ করে ডাটাবেজে সেভ করা (আপনার স্কিমা অনুযায়ী)
    const hashedToken = hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // ৭ দিন মেয়াদকাল

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        hashedToken,
        expiresAt,
      },
    });

    // 🎯 গ. Refresh Token টিকে ব্রাউজারে একটি সুরক্ষিত httpOnly কুকি হিসেবে সেট করা
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // প্রোডাকশনে শুধুমাত্র HTTPS-এ ট্র্যান্সফার হবে
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // ৭ দিন মিলিসেকেন্ডে
    });

    // 🎯 ঘ. Access Token এবং ইউজার ইনফো রেসপন্স বডিতে পাঠানো
    return ApiResponse.success(
      res, 
      {
        accessToken,
        user: { id: user.id, email: user.email, name: user.name }
      }, 
      "Logged in successfully"
    );
  });

  // 3. GET CURRENT USER PROFILE
  me = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized("Not authenticated");
    }
    const user = await authService.getMe(req.user.userId);
    return ApiResponse.success(res, user, "Current user fetched successfully");
  });

  // 4. LOGOUT (Secure Token Revocation / DB Entry Cleanup)
  logout = asyncHandler(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {
      const hashedToken = hashToken(refreshToken);
      
      // 🎯 ক. সিকিউরিটির জন্য ডাটাবেজের `refresh_tokens` টেবিল থেকে এন্ট্রিটি মুছে দেওয়া (Revoke)
      await prisma.refreshToken.deleteMany({
        where: { hashedToken },
      });
    }

    // 🎯 খ. ব্রাউজার থেকে httpOnly কুকিটি ক্লিয়ার করে দেওয়া
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    return ApiResponse.success(res, null, "Logged out successfully and session revoked");
  });
}

export const authController = new AuthController();