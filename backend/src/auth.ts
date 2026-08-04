import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { env } from "./config/env";

const router = Router();
const prisma = new PrismaClient();
// 🛠️ আগে এখানে আলাদা `process.env.JWT_SECRET || "supersecretkey"` ব্যবহার হতো, যেটা
// auth.middleware.ts-এর verify করার সিক্রেটের সাথে মিলত না ("invalid signature" এরর দিতো)।
// এখন সারা অ্যাপে একটাই সিক্রেট ব্যবহার হচ্ছে: env.JWT_ACCESS_SECRET (.env থেকে আসে)।

// 📌 Signup Route
router.post("/register", async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    const cleanEmail = email.toLowerCase().trim();

    const existingUser = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "User already exists with this email" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        password: hashedPassword,
        name,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Admin registered successfully",
      data: { id: user.id, email: user.email, name: user.name },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error during registration" });
  }
});

// 📌 Login Route
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });

    if (!user) {
      return res.status(400).json({ success: false, message: "Invalid email or password" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({ success: false, message: "Invalid email or password" });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, env.JWT_ACCESS_SECRET, {
      expiresIn: "7d",
    });

    return res.json({
      success: true,
      message: "Login successful",
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error during login" });
  }
});

export default router;