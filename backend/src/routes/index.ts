import { Router } from "express";
import orderRoutes from "./orderRoutes";
import webhookRoutes from "./webhook.routes";
import settingsRoutes from "./settings.routes";

const router = Router();

router.use("/orders", orderRoutes);
router.use("/webhooks", webhookRoutes);
router.use("/settings", settingsRoutes);

export default router;