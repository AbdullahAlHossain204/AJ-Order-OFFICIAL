import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middlewares/auth.middleware";
import { encrypt, decrypt } from "../lib/crypto";

const router = Router();

router.use(authenticate);

// GET /settings/courier — নিজের Steadfast কানেকশন স্ট্যাটাস দেখা (আসল key ফেরত দেওয়া হয় না, শুধু masked)
router.get("/courier", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const connected = Boolean(user.steadfastApiKeyEnc && user.steadfastSecretKeyEnc);
    let maskedApiKey: string | null = null;

    if (connected && user.steadfastApiKeyEnc) {
      try {
        const apiKey = decrypt(user.steadfastApiKeyEnc);
        maskedApiKey = apiKey.length > 4 ? `••••••${apiKey.slice(-4)}` : "••••••";
      } catch {
        maskedApiKey = null;
      }
    }

    return res.json({ success: true, data: { connected, maskedApiKey } });
  } catch (err: any) {
    console.error("❌ Fetch Courier Settings Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch settings" });
  }
});

// PUT /settings/courier — নিজের Steadfast API Key/Secret Key সেভ করা (এনক্রিপ্ট করে)
router.put("/courier", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { apiKey, secretKey } = req.body as { apiKey?: string; secretKey?: string };

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    if (!apiKey?.trim() || !secretKey?.trim()) {
      return res.status(400).json({ success: false, error: "apiKey ও secretKey দুটোই আবশ্যক" });
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        steadfastApiKeyEnc: encrypt(apiKey.trim()),
        steadfastSecretKeyEnc: encrypt(secretKey.trim()),
      },
    });

    return res.json({ success: true, message: "Steadfast credentials সফলভাবে সেভ হয়েছে" });
  } catch (err: any) {
    console.error("❌ Save Courier Settings Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to save settings" });
  }
});

// DELETE /settings/courier — নিজের অ্যাকাউন্ট ডিসকানেক্ট করা
router.delete("/courier", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { steadfastApiKeyEnc: null, steadfastSecretKeyEnc: null },
    });

    return res.json({ success: true, message: "Steadfast অ্যাকাউন্ট ডিসকানেক্ট করা হয়েছে" });
  } catch (err: any) {
    console.error("❌ Disconnect Courier Settings Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to disconnect" });
  }
});

export default router;