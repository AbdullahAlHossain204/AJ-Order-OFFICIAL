import { Router, Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { handleSteadfastWebhook } from "../controllers/webhook.controller";

const router = Router();

// পাবলিক এন্ডপয়েন্ট — courier company সরাসরি call করে, তাই token যাচাই করা হচ্ছে
function verifyWebhookToken(req: Request, res: Response, next: NextFunction) {
  if (env.STEADFAST_WEBHOOK_TOKEN && req.query.token !== env.STEADFAST_WEBHOOK_TOKEN) {
    return res.status(401).json({ success: false, message: "Invalid webhook token" });
  }
  next();
}

router.post("/steadfast", verifyWebhookToken, handleSteadfastWebhook);

export default router;