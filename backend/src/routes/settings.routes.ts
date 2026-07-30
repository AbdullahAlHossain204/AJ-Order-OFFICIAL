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

// =======================================================================
// 💬 SOCIAL (Facebook Messenger / WhatsApp) — Webhook দিয়ে অটো-অর্ডার নেওয়ার জন্য
// =======================================================================

// GET /settings/social — নিজের Facebook/WhatsApp কানেকশন স্ট্যাটাস দেখা
router.get("/social", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const [facebook, whatsapp] = await Promise.all([
      prisma.socialConnection.findFirst({ where: { shopId: userId, platform: "FACEBOOK" } }),
      prisma.socialConnection.findFirst({ where: { shopId: userId, platform: "WHATSAPP" } }),
    ]);

    return res.json({
      success: true,
      data: {
        facebook: facebook
          ? { connected: true, pageId: facebook.externalId, label: facebook.label }
          : { connected: false },
        whatsapp: whatsapp
          ? { connected: true, phoneNumberId: whatsapp.externalId, label: whatsapp.label }
          : { connected: false },
      },
    });
  } catch (err: any) {
    console.error("❌ Fetch Social Settings Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch social settings" });
  }
});

// PUT /settings/social/facebook — নিজের Facebook Page কানেক্ট করা (Page ID + Page Access Token)
router.put("/social/facebook", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { pageId, pageAccessToken, label } = req.body as {
      pageId?: string;
      pageAccessToken?: string;
      label?: string;
    };

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    if (!pageId?.trim() || !pageAccessToken?.trim()) {
      return res.status(400).json({ success: false, error: "pageId ও pageAccessToken দুটোই আবশ্যক" });
    }

    const externalId = pageId.trim();

    // এই Page ID অন্য কোনো শপে আগে থেকে কানেক্ট করা থাকলে আটকে দেওয়া হচ্ছে
    const existing = await prisma.socialConnection.findUnique({
      where: { platform_externalId: { platform: "FACEBOOK", externalId } },
    });
    if (existing && existing.shopId !== userId) {
      return res.status(409).json({
        success: false,
        error: "এই Facebook Page ইতিমধ্যে অন্য একটি অ্যাকাউন্টে কানেক্ট করা আছে",
      });
    }

    await prisma.socialConnection.upsert({
      where: { platform_externalId: { platform: "FACEBOOK", externalId } },
      update: { accessTokenEnc: encrypt(pageAccessToken.trim()), label: label?.trim() || null, shopId: userId },
      create: {
        shopId: userId,
        platform: "FACEBOOK",
        externalId,
        accessTokenEnc: encrypt(pageAccessToken.trim()),
        label: label?.trim() || null,
      },
    });

    // একবারে একটাই Page সাপোর্ট করা হচ্ছে — আগে অন্য কোনো Page কানেক্ট করা থাকলে সেটা সরিয়ে দেওয়া হলো
    await prisma.socialConnection.deleteMany({
      where: { shopId: userId, platform: "FACEBOOK", NOT: { externalId } },
    });

    return res.json({ success: true, message: "Facebook Page সফলভাবে কানেক্ট করা হয়েছে" });
  } catch (err: any) {
    console.error("❌ Connect Facebook Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to connect Facebook Page" });
  }
});

// PUT /settings/social/whatsapp — নিজের WhatsApp Business নাম্বার কানেক্ট করা (Phone Number ID + Access Token)
router.put("/social/whatsapp", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { phoneNumberId, accessToken, label } = req.body as {
      phoneNumberId?: string;
      accessToken?: string;
      label?: string;
    };

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    if (!phoneNumberId?.trim() || !accessToken?.trim()) {
      return res.status(400).json({ success: false, error: "phoneNumberId ও accessToken দুটোই আবশ্যক" });
    }

    const externalId = phoneNumberId.trim();

    const existing = await prisma.socialConnection.findUnique({
      where: { platform_externalId: { platform: "WHATSAPP", externalId } },
    });
    if (existing && existing.shopId !== userId) {
      return res.status(409).json({
        success: false,
        error: "এই WhatsApp নাম্বার ইতিমধ্যে অন্য একটি অ্যাকাউন্টে কানেক্ট করা আছে",
      });
    }

    await prisma.socialConnection.upsert({
      where: { platform_externalId: { platform: "WHATSAPP", externalId } },
      update: { accessTokenEnc: encrypt(accessToken.trim()), label: label?.trim() || null, shopId: userId },
      create: {
        shopId: userId,
        platform: "WHATSAPP",
        externalId,
        accessTokenEnc: encrypt(accessToken.trim()),
        label: label?.trim() || null,
      },
    });

    await prisma.socialConnection.deleteMany({
      where: { shopId: userId, platform: "WHATSAPP", NOT: { externalId } },
    });

    return res.json({ success: true, message: "WhatsApp নাম্বার সফলভাবে কানেক্ট করা হয়েছে" });
  } catch (err: any) {
    console.error("❌ Connect WhatsApp Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to connect WhatsApp" });
  }
});

// DELETE /settings/social/:platform — কানেকশন সরিয়ে ফেলা (facebook | whatsapp)
router.delete("/social/:platform", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const platformParam = req.params.platform?.toUpperCase();

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    if (platformParam !== "FACEBOOK" && platformParam !== "WHATSAPP") {
      return res.status(400).json({ success: false, error: "platform অবশ্যই facebook অথবা whatsapp হতে হবে" });
    }

    await prisma.socialConnection.deleteMany({ where: { shopId: userId, platform: platformParam } });

    return res.json({ success: true, message: "কানেকশন সরিয়ে ফেলা হয়েছে" });
  } catch (err: any) {
    console.error("❌ Disconnect Social Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to disconnect" });
  }
});

export default router;