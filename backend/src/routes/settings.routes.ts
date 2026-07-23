import { Router, Request, Response } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { prisma } from "../lib/prisma";

const router = Router();
router.use(authenticate);

// GET — বর্তমান courier সেটিংস দেখাবে (secret মাসক্‌ড করে)
router.get("/courier", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const setting = await prisma.courierSetting.findUnique({ where: { shopId: userId } });
    if (!setting) return res.json({ success: true, data: null });

    return res.json({
      success: true,
      data: {
        provider: setting.provider,
        apiKey: setting.apiKey,
        secretKey: setting.secretKey.slice(0, 4) + "••••••••",
      },
    });
  } catch (err: any) {
    console.error("❌ Get Courier Settings Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch settings" });
  }
});

// PUT — নিজের Steadfast API key/secret সেভ বা আপডেট করবে
router.put("/courier", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const { apiKey, secretKey, provider } = req.body;

    if (!apiKey || !secretKey) {
      return res.status(400).json({ success: false, error: "apiKey এবং secretKey দুটোই লাগবে" });
    }

    const setting = await prisma.courierSetting.upsert({
      where: { shopId: userId },
      update: { apiKey, secretKey, provider: provider || "STEADFAST" },
      create: { shopId: userId, apiKey, secretKey, provider: provider || "STEADFAST" },
    });

    return res.json({
      success: true,
      message: "Courier settings সেভ হয়েছে",
      data: { provider: setting.provider },
    });
  } catch (err: any) {
    console.error("❌ Save Courier Settings Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to save settings" });
  }
});

export default router;