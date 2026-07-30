import { Router, Request, Response } from "express";
import { getTenantPrisma } from "../lib/prisma";
import { authenticate } from "../middlewares/auth.middleware";

const router = Router();

// =======================================================================
// 🔐 PROTECTED ROUTES (এই রাউটের নিচের সব এপিআই-তে Auth বাধ্যতামূলক)
// =======================================================================
router.use(authenticate);

// 🎯 প্রতিটা কাস্টমারের অর্ডার হিস্ট্রি থেকে সামারি (মোট অর্ডার, মোট খরচ, শেষ অর্ডারের তারিখ) বের করা
function withOrderSummary(customer: any) {
  const orders = customer.orders ?? [];
  const totalOrders = orders.length;
  const totalSpent = orders.reduce((sum: number, o: any) => sum + o.totalPrice, 0);
  const lastOrderDate = totalOrders > 0 ? orders[0].createdAt : null;

  return { ...customer, totalOrders, totalSpent, lastOrderDate };
}

// 1. GET ALL CUSTOMERS (প্রতিটার সাথে অর্ডার সামারি সহ — লিস্ট পেজের জন্য)
router.get("/", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized user token missing" });
    }

    const tenantDb = getTenantPrisma(userId);

    const customers = await (tenantDb.customer as any).findMany({
      include: {
        orders: {
          orderBy: { createdAt: "desc" },
          select: { id: true, totalPrice: true, createdAt: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const data = customers.map(withOrderSummary);

    return res.json({ success: true, data });
  } catch (err: any) {
    console.error("❌ Fetch Customers Error Details:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch customers" });
  }
});

// 2. GET SINGLE CUSTOMER + তার পুরো অর্ডার হিস্ট্রি (Customer Order History Page-এর জন্য)
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized user token missing" });
    }

    const tenantDb = getTenantPrisma(userId);

    const customer = await (tenantDb.customer as any).findFirst({
      where: { id },
      include: {
        orders: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!customer) {
      return res.status(404).json({ success: false, error: "Customer not found" });
    }

    return res.json({ success: true, data: withOrderSummary(customer) });
  } catch (err: any) {
    console.error("❌ Fetch Customer Detail Error Details:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch customer" });
  }
});

export default router;
