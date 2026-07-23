import { Router, Request, Response } from "express";
import { getTenantPrisma, prisma } from "../lib/prisma";
import { authenticate } from "../middlewares/auth.middleware";
import { bookOrderWithSteadfast, bookOrderWithPathao } from "../services/courier.service";

const router = Router();

router.use(authenticate);

// 1. GET ALL ORDERS / REPORT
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

// 2. CREATE ORDER
router.post("/", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const {
      productName,
      name,
      quantity,
      qty,
      totalPrice,
      price,
      source,
      customerName,
      customerPhone,
      note,
      address, // 👈 নতুন
    } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }

    const finalProductName = productName || name || "Unnamed Product";
    const finalTotalPrice = totalPrice !== undefined ? totalPrice : (price !== undefined ? price : 0);

    const tenantDb = getTenantPrisma(userId);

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

    const orderData: any = {
      productName: finalProductName,
      quantity: Number(quantity || qty || 1),
      totalPrice: Number(finalTotalPrice),
      source: source || "MANUAL",
      note: note || null,
      address: address || null, // 👈 নতুন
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

// 3. UPDATE ORDER
router.patch("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const {
      productName,
      quantity,
      totalPrice,
      status,
      source,
      customerName,
      customerPhone,
      note,
      address, // 👈 নতুন
    } = req.body;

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
        ...(address && { address }), // 👈 নতুন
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

// 4. DELETE ORDER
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

// 5. BULK COURIER BOOKING (Steadfast / Pathao) — প্রতিটা shop-এর নিজের API key/secret ব্যবহার করে
router.post("/courier/book", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { orderIds, provider } = req.body as {
      orderIds: string[];
      provider?: "STEADFAST" | "PATHAO";
    };

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({ success: false, error: "orderIds must be a non-empty array" });
    }

    const setting = await prisma.courierSetting.findUnique({ where: { shopId: userId } });
    if (!setting) {
      return res.status(400).json({
        success: false,
        error: "প্রথমে Settings পেজে গিয়ে আপনার Steadfast API Key/Secret বসান",
      });
    }

    const tenantDb = getTenantPrisma(userId);
    const selectedProvider = provider || setting.provider || "STEADFAST";
    const credentials = { apiKey: setting.apiKey, secretKey: setting.secretKey };

    const orders = await (tenantDb.order as any).findMany({
      where: { id: { in: orderIds } },
      include: { customer: true },
    });

    const results: any[] = [];

    for (const order of orders) {
      if (order.trackingCode) {
        results.push({ orderId: order.id, success: false, message: "Already booked" });
        continue;
      }

      const phone = order.customer?.phone;
      const recipientAddress = order.address || order.note;

      if (!phone || !recipientAddress) {
        results.push({ orderId: order.id, success: false, message: "Missing recipient phone or address" });
        continue;
      }

      const bookingInput = {
        invoice: order.id,
        recipientName: order.customer?.name || "Customer",
        recipientPhone: phone,
        recipientAddress,
        codAmount: order.totalPrice,
        note: order.note || undefined,
      };

      const result =
        selectedProvider === "PATHAO"
          ? await bookOrderWithPathao(credentials, bookingInput)
          : await bookOrderWithSteadfast(credentials, bookingInput);

      if (result.success) {
        await (tenantDb.order as any).updateMany({
          where: { id: order.id },
          data: {
            courierProvider: selectedProvider,
            trackingCode: result.trackingCode,
            consignmentId: result.consignmentId,
            courierStatus: "BOOKED",
          },
        });
      }

      results.push({ orderId: order.id, ...result });
    }

    const bookedCount = results.filter((r) => r.success).length;

    return res.json({
      success: true,
      message: `${bookedCount}/${orders.length} orders booked successfully`,
      data: results,
    });
  } catch (err: any) {
    console.error("❌ Bulk Courier Booking Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Bulk courier booking failed" });
  }
});

export default router;