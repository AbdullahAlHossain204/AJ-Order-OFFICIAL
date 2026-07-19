import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'your-access-secret';
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'your-refresh-secret';

// ১. Access Token জেনারেট (মেয়াদ: ১৫ মিনিট)
export const generateAccessToken = (userId: string, email: string) => {
  return jwt.sign({ userId, email }, ACCESS_TOKEN_SECRET, { expiresIn: '15m' });
};

// ২. Refresh Token জেনারেট (মেয়াদ: ৭ দিন)
export const generateRefreshToken = (userId: string, email: string) => {
  return jwt.sign({ userId, email }, REFRESH_TOKEN_SECRET, { expiresIn: '7d' });
};

// ৩. ক্রিপ্টোগ্রাফিক SHA256 Hash ফাংশন (যা DB-তে সেভ হবে)
export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

// ৪. Refresh Token ভেরিফাই করার ফাংশন
export const verifyRefreshToken = (token: string) => {
  try {
    return jwt.verify(token, REFRESH_TOKEN_SECRET) as { userId: string; email: string };
  } catch (error) {
    return null;
  }
};