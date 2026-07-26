import { Router, Request, Response } from "express";
import { getTenantPrisma, prisma } from "../lib/prisma";
import { authenticate } from "../middlewares/auth.middleware";
import { taskQueue } from "../queues/task.queue";
import { createSteadfastOrder } from "../services/courier.service";
import { decrypt } from "../lib/crypto";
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
    const { productName, name, quantity, qty, totalPrice, price, source, customerName, customerPhone, customerAddress, note } = req.body;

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
            address: customerAddress || null,
            shopId: userId,
          },
        });
      } else if (customerAddress && !customer.address) {
        // ঠিকানা আগে সেভ করা না থাকলে এবার আপডেট করে দেওয়া হলো
        customer = await (tenantDb.customer as any).update({
          where: { id: customer.id },
          data: { address: customerAddress },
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

    // 📱 অর্ডার কনফার্ম হওয়ার সাথে সাথে SMS/WhatsApp পাঠানোর জব কিউতে যোগ করা হলো।
    // এটা background queue-তে চলে (BullMQ), তাই SMS পাঠাতে দেরি হলেও
    // অর্ডার তৈরির API response আটকে থাকবে না বা fail করবে না।
    if (newOrder.customer?.phone) {
      try {
        await taskQueue.add("SEND_SMS", {
          type: "SEND_SMS",
          data: {
            phone: newOrder.customer.phone,
            orderId: newOrder.id,
            productName: newOrder.productName,
            totalPrice: newOrder.totalPrice,
            customerName: newOrder.customer.name,
          },
        });
      } catch (queueErr) {
        // SMS জব কিউ করতে ব্যর্থ হলেও (যেমন Redis ডাউন থাকলে) অর্ডার তৈরি
        // ব্যর্থ হওয়া উচিত না, তাই এখানে শুধু লগ করা হচ্ছে
        console.error("⚠️ Failed to queue SMS job:", queueErr);
      }
    }

    return res.status(201).json({ success: true, data: newOrder });
  } catch (err: any) {
    console.error("❌❌ [DATABASE/ORDER CRASH DETAILS] ❌❌", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to create order" });
  }
});

// 3. 📜 CUSTOMER ORDER HISTORY — একজন কাস্টমারের সব পুরনো অর্ডার, মোট খরচ, শেষ অর্ডারের তারিখ
router.get("/customer/:customerId/history", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { customerId } = req.params;

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }

    const tenantDb = getTenantPrisma(userId);

    // 👇 tenantDb.customer.findFirst নিজে থেকেই shopId দিয়ে ফিল্টার করে,
    // তাই অন্য কোনো শপের কাস্টমারের ডাটা দেখা যাবে না
    const customer = await (tenantDb.customer as any).findFirst({
      where: { id: customerId },
    });

    if (!customer) {
      return res.status(404).json({ success: false, error: "কাস্টমার পাওয়া যায়নি" });
    }

    const orders = await (tenantDb.order as any).findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
    });

    const totalSpent = orders.reduce((sum: number, o: any) => sum + (Number(o.totalPrice) || 0), 0);
    const lastOrderDate = orders.length > 0 ? orders[0].createdAt : null;

    return res.json({
      success: true,
      data: {
        customer,
        orders,
        stats: {
          totalOrders: orders.length,
          totalSpent,
          lastOrderDate,
        },
      },
    });
  } catch (err: any) {
    console.error("❌ Fetch Customer History Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch customer history" });
  }
});

// 4. 🚚 COURIER BOOKING (Steadfast) — একসাথে একটা বা একাধিক অর্ডার বুক করা যায়
router.post("/courier/book", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { orderIds } = req.body as { orderIds: string[] };

    if (!userId) {
      return res.status(401).json({ success: false, error: "Unauthorized: Missing User Token" });
    }

    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({ success: false, error: "orderIds আবশ্যক (একটা অ্যারে হিসেবে পাঠাতে হবে)" });
    }

    // 🔑 প্রতিটা শপ নিজের Steadfast অ্যাকাউন্ট দিয়েই বুক করবে — কোনো shared/global key ব্যবহার করা হয় না
    const shopUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!shopUser?.steadfastApiKeyEnc || !shopUser?.steadfastSecretKeyEnc) {
      return res.status(400).json({
        success: false,
        error: "আপনার Steadfast অ্যাকাউন্ট এখনো কানেক্ট করা হয়নি। 'Courier Settings' থেকে নিজের API Key ও Secret Key যোগ করুন।",
      });
    }

    const credentials = {
      apiKey: decrypt(shopUser.steadfastApiKeyEnc),
      secretKey: decrypt(shopUser.steadfastSecretKeyEnc),
    };

    const tenantDb = getTenantPrisma(userId);
    const results: Array<{ orderId: string; success: boolean; trackingCode?: string; error?: string }> = [];

    for (const orderId of orderIds) {
      const order = await (tenantDb.order as any).findFirst({
        where: { id: orderId },
        include: { customer: true },
      });

      if (!order) {
        results.push({ orderId, success: false, error: "অর্ডার পাওয়া যায়নি" });
        continue;
      }

      if (!order.customer?.phone) {
        results.push({ orderId, success: false, error: "কাস্টমারের ফোন নম্বর নেই" });
        continue;
      }

      if (!order.customer?.address) {
        results.push({
          orderId,
          success: false,
          error: "কাস্টমারের ঠিকানা নেই — অর্ডার এডিট করে ঠিকানা যোগ করুন, তারপর আবার বুক করুন",
        });
        continue;
      }

      try {
        const consignment = await createSteadfastOrder(credentials, {
          invoice: order.id.slice(0, 12),
          recipientName: order.customer.name || "Customer",
          recipientPhone: order.customer.phone,
          recipientAddress: order.customer.address,
          codAmount: order.totalPrice,
          note: order.note ?? undefined,
        });

        await (tenantDb.order as any).updateMany({
          where: { id: orderId },
          data: {
            courierProvider: "STEADFAST",
            consignmentId: String(consignment.consignment_id),
            trackingCode: consignment.tracking_code,
            courierStatus: "BOOKED",
            status: "SHIPPED",
          },
        });

        results.push({ orderId, success: true, trackingCode: consignment.tracking_code });
      } catch (courierErr: any) {
        results.push({ orderId, success: false, error: courierErr.message || "কুরিয়ার বুকিং ব্যর্থ হয়েছে" });
      }
    }

    const anySuccess = results.some((r) => r.success);
    return res.status(anySuccess ? 200 : 400).json({ success: anySuccess, data: results });
  } catch (err: any) {
    console.error("❌ Courier Booking Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to book courier" });
  }
});

// 5. UPDATE ORDER (Ensuring User/Tenant Owns The Order)
router.patch("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { productName, quantity, totalPrice, status, source, customerName, customerPhone, customerAddress, note } = req.body;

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
            address: customerAddress || null,
            shopId: userId,
          },
        });
      } else if (customerName || customerAddress) {
        customer = await (tenantDb.customer as any).update({
          where: { id: customer.id },
          data: {
            ...(customerName && { name: customerName }),
            ...(customerAddress && { address: customerAddress }),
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