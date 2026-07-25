import { Router } from "express";
import orderRoutes from "./orderRoutes"; // আমাদের তৈরি করা রাউট
import settingsRoutes from "./settings.routes"; // 🔐 প্রতিটা শপের নিজস্ব courier credentials সেটিংস

const router = Router();

// আমাদের নতুন অর্ডার রাউট যুক্ত করা হলো
router.use("/orders", orderRoutes);
router.use("/settings", settingsRoutes);

export default router;