import { Router, Request, Response } from "express";
import { validate } from "../middlewares/validate.middleware";
import { regexParserSchema } from "../validators/parser.validator";
import { heavyTaskLimiter } from "../middlewares/rateLimiter.middleware";

const router = Router();

// 🛡️ অত্যন্ত টাইট সিকিউরিটি ও রেট লিমিট সহ Regex Parser Endpoint
router.post(
  "/parse-regex",
  heavyTaskLimiter,              // 👈 ১ মিনিটে সর্বোচ্চ ১০ বার কল করা যাবে (DoS প্রোটেকশন)
  validate(regexParserSchema),   // 👈 Zod দিয়ে ইনপুট সাইজ (max 10k chars) ও ক্ষতিকর Regex প্যাটার্ন চেক
  async (req: Request, res: Response) => {
    try {
      const { textToParse, pattern } = req.body;

      // 🎯 সুরক্ষিতভাবে রেগুলার এক্সপ্রেশন তৈরি ও পার্স করা
      const regex = new RegExp(pattern, "g");
      const matches = textToParse.match(regex);

      return res.json({ 
        success: true, 
        data: matches || [], 
        message: "Text parsed safely!" 
      });
    } catch (err: any) {
      return res.status(400).json({ 
        success: false, 
        error: "Invalid regular expression pattern" 
      });
    }
  }
);

export default router;