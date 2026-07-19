import { Router, Request, Response } from "express";
import { getTenantPrisma } from "../lib/prisma";
import { authenticate } from "../middlewares/auth.middleware";
const router = Router();

// =======================================================================
// 🔐 PROTECTED ROUTES (এই রাউটের নিচের সব এপিআই-তে Auth বাধ্যতামূলক)
// =======================================================================
router.use(authenticate);

// 1. GET ALL ORDERS / REPORT (Logged-in User / Tenant Wise Filtered)
router.get("/report", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized user token missing" });
    }

    const tenantDb = getTenantPrisma(userId);

    const orders = await (tenantDb.order as any).findMany({
      include: { customer: true },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ success: true, data: orders });
  } catch (err: any) {
    console.error("❌ Fetch Orders Error Details:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch orders" });
  }
});

// 2. CREATE ORDER (Robust & Safe Multi-Tenant Order Creation)
router.post("/", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { productName, name, quantity, qty, totalPrice, price, source, customerName, customerPhone, note } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }

    const finalProductName = productName || name || "Unnamed Product";
    const finalTotalPrice = totalPrice !== undefined ? totalPrice : (price !== undefined ? price : 0);

    const tenantDb = getTenantPrisma(userId);

    // 🎯 Customer Safe Handling
    let customerId: string | null = null;
    if (customerPhone) {
      let customer = await (tenantDb.customer as any).findFirst({
        where: { phone: customerPhone },
      });

      if (!customer) {
        customer = await (tenantDb.customer as any).create({
          data: {
            name: customerName || "Unknown Customer",
            phone: customerPhone,
            shopId: userId,
          },
        });
      }
      customerId = customer.id;
    }

    // 🎯 Creating Order
    const orderData: any = {
      productName: finalProductName,
      quantity: Number(quantity || qty || 1),
      totalPrice: Number(finalTotalPrice),
      source: source || "MANUAL",
      note: note || null,
      userId,
      shopId: userId,
    };

    if (customerId) {
      orderData.customerId = customerId;
    }

    const newOrder = await (tenantDb.order as any).create({
      data: orderData,
      include: { customer: true },
    });

    return res.status(201).json({ success: true, data: newOrder });
  } catch (err: any) {
    console.error("❌❌ [DATABASE/ORDER CRASH DETAILS] ❌❌", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to create order" });
  }
});

// 3. UPDATE ORDER (Ensuring User/Tenant Owns The Order)
router.patch("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { productName, quantity, totalPrice, status, source, customerName, customerPhone, note } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }

    const tenantDb = getTenantPrisma(userId);

    const existingOrder = await (tenantDb.order as any).findFirst({
      where: { id },
    });

    if (!existingOrder) {
      return res.status(404).json({ success: false, error: "Order not found or unauthorized to edit" });
    }

    let customerId: string | undefined = undefined;
    if (customerPhone) {
      let customer = await (tenantDb.customer as any).findFirst({
        where: { phone: customerPhone },
      });

      if (!customer) {
        customer = await (tenantDb.customer as any).create({
          data: {
            name: customerName || "Unknown Customer",
            phone: customerPhone,
            shopId: userId,
          },
        });
      }
      customerId = customer.id;
    }

    await (tenantDb.order as any).updateMany({
      where: { id },
      data: {
        ...(productName && { productName }),
        ...(quantity && { quantity: Number(quantity) }),
        ...(totalPrice && { totalPrice: Number(totalPrice) }),
        ...(status && { status }),
        ...(source && { source }),
        ...(note && { note }),
        ...(customerId && { customerId }),
      },
    });

    const updatedOrder = await (tenantDb.order as any).findFirst({
      where: { id },
      include: { customer: true },
    });

    return res.json({ success: true, data: updatedOrder });
  } catch (err: any) {
    console.error("❌ Update Order Error Details:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to update order" });
  }
});

// 4. DELETE ORDER (Ensuring User/Tenant Owns The Order)
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }

    const tenantDb = getTenantPrisma(userId);

    const existingOrder = await (tenantDb.order as any).findFirst({
      where: { id },
    });

    if (!existingOrder) {
      return res.status(404).json({ success: false, error: "Order not found or unauthorized to delete" });
    }

    await (tenantDb.order as any).deleteMany({ where: { id } });
    return res.json({ success: true, message: "Order deleted successfully" });
  } catch (err: any) {
    console.error("❌ Delete Order Error Details:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to delete order" });
  }
});

export default router;