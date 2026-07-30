import { Router } from "express";
import orderRoutes from "./orderRoutes"; // আমাদের তৈরি করা রাউট
import settingsRoutes from "./settings.routes"; // 🔐 প্রতিটা শপের নিজস্ব courier credentials সেটিংস
import customerRoutes from "./customerRoutes"; // 👤 কাস্টমার লিস্ট ও অর্ডার হিস্ট্রি
import webhookRoutes from "./webhookRoutes"; // 💬 Facebook Messenger / WhatsApp থেকে সরাসরি অর্ডার

const router = Router();

// আমাদের নতুন অর্ডার রাউট যুক্ত করা হলো
router.use("/orders", orderRoutes);
router.use("/settings", settingsRoutes);
router.use("/customers", customerRoutes);
// 🔓 নোট: webhookRoutes ইচ্ছাকৃতভাবে `authenticate` ছাড়া — Meta সরাসরি এই URL কল করে,
// এখানে নিরাপত্তা webhookRoutes.ts-এর ভেতরে verify_token/signature চেক দিয়ে হ্যান্ডেল করা হয়
router.use("/webhooks", webhookRoutes);

export default router;