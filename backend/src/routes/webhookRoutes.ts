import { Router, Request, Response } from "express";
import crypto from "crypto";
import { prisma, getTenantPrisma } from "../lib/prisma";
import { decrypt } from "../lib/crypto";
import { env } from "../config/env";
import { taskQueue } from "../queues/task.queue";
import { sendFacebookMessage, sendWhatsAppMessage } from "../services/messaging.service";
import { parseOrderMessage, isOrderMessageComplete, ORDER_FORMAT_GUIDE } from "../services/orderParser.service";

const router = Router();

// =======================================================================
// 💬 PUBLIC ROUTES — এগুলো Meta (Facebook/WhatsApp) সরাসরি কল করে,
// তাই এখানে কোনো `authenticate` middleware নেই। নিরাপত্তার জন্য বরং:
//  ১. GET verify-এ verify_token মিলিয়ে দেখা হয়
//  ২. POST-এ X-Hub-Signature-256 হেডার মিলিয়ে দেখা হয় (নিচের verifySignature দেখুন)
// =======================================================================

// Meta থেকে আসা request সত্যিই Meta-র কিনা যাচাই — App Secret দিয়ে HMAC মিলিয়ে
function verifySignature(req: Request): boolean {
  if (!env.META_APP_SECRET) {
    // App Secret সেট করা না থাকলে (dev/testing) যাচাই স্কিপ করা হয়, কিন্তু production-এ অবশ্যই সেট করা উচিত
    return true;
  }

  const signatureHeader = req.get("x-hub-signature-256");
  const rawBody = (req as any).rawBody as Buffer | undefined;

  if (!signatureHeader || !rawBody) return false;

  const expected =
    "sha256=" + crypto.createHmac("sha256", env.META_APP_SECRET).update(rawBody).digest("hex");

  try {
    return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
  } catch {
    return false;
  }
}

// একটা ইনকামিং মেসেজ থেকে অর্ডার তৈরি করা + কাস্টমারকে রিপ্লাই পাঠানো (Facebook ও WhatsApp দুটোতেই কমন লজিক)
async function handleIncomingOrderMessage(params: {
  shopId: string;
  messageText: string;
  source: "FACEBOOK" | "WHATSAPP";
  reply: (text: string) => Promise<void>;
}) {
  const { shopId, messageText, source, reply } = params;
  const parsed = parseOrderMessage(messageText);

  // ফরম্যাট না মিললে ম্যানুয়ালি বসাতে হবে না — বরং কাস্টমারকে সঠিক ফরম্যাট বলে দেওয়া হয়
  if (!isOrderMessageComplete(parsed)) {
    await reply(ORDER_FORMAT_GUIDE);
    return;
  }

  const tenantDb = getTenantPrisma(shopId);

  // 🎯 Customer খোঁজা / তৈরি করা (ফোন নম্বর দিয়ে) — orderRoutes.ts-এর সাথে সামঞ্জস্যপূর্ণ লজিক
  let customer = await (tenantDb.customer as any).findFirst({ where: { phone: parsed.customerPhone } });
  if (!customer) {
    customer = await (tenantDb.customer as any).create({
      data: {
        name: parsed.customerName || "Unknown Customer",
        phone: parsed.customerPhone,
        address: parsed.customerAddress || null,
      },
    });
  } else if (parsed.customerAddress && !customer.address) {
    customer = await (tenantDb.customer as any).update({
      where: { id: customer.id },
      data: { address: parsed.customerAddress },
    });
  }

  const newOrder = await (tenantDb.order as any).create({
    data: {
      productName: parsed.productName,
      quantity: parsed.quantity,
      totalPrice: parsed.totalPrice,
      source,
      note: `${source === "FACEBOOK" ? "Messenger" : "WhatsApp"} থেকে অটোমেটিক তৈরি হয়েছে`,
      customerId: customer.id,
    },
    include: { customer: true },
  });

  // 📱 কনফার্মেশন SMS পাঠানোর জব — orderRoutes.ts-এর মতোই ব্যাকগ্রাউন্ড কিউতে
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
      console.error("⚠️ Failed to queue SMS job (webhook order):", queueErr);
    }
  }

  await reply(
    `ধন্যবাদ${parsed.customerName ? " " + parsed.customerName : ""}! আপনার অর্ডার (${newOrder.productName} x${newOrder.quantity}) কনফার্ম হয়েছে। শীঘ্রই যোগাযোগ করা হবে।`
  );
}

// =======================================================================
// 📘 FACEBOOK MESSENGER
// =======================================================================

// GET — Meta App-এর Webhook সেটআপের সময় একবারই কল হয় (verify_token মিলিয়ে challenge ফেরত দিতে হয়)
router.get("/facebook", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token && token === env.META_WEBHOOK_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// POST — প্রতিটা ইনকামিং Messenger মেসেজ এখানে আসে
router.post("/facebook", async (req: Request, res: Response) => {
  // Meta ৫ সেকেন্ডের মধ্যে 200 না পেলে বারবার একই ইভেন্ট রিট্রাই করে,
  // তাই আগে অবিলম্বে 200 পাঠিয়ে দিয়ে, তারপর ব্যাকগ্রাউন্ডে প্রসেস করা হচ্ছে
  res.sendStatus(200);

  if (!verifySignature(req)) {
    console.error("❌ Invalid Facebook webhook signature — ignoring event");
    return;
  }

  try {
    const body = req.body;
    if (body.object !== "page") return;

    for (const entry of body.entry ?? []) {
      const pageId = entry.id;
      const connection = await prisma.socialConnection.findUnique({
        where: { platform_externalId: { platform: "FACEBOOK", externalId: pageId } },
      });
      if (!connection) {
        console.warn(`⚠️ Facebook webhook: no shop connected for Page ID ${pageId}`);
        continue;
      }

      const pageAccessToken = decrypt(connection.accessTokenEnc);

      for (const messagingEvent of entry.messaging ?? []) {
        const senderId = messagingEvent.sender?.id;
        const text = messagingEvent.message?.text;
        if (!senderId || !text) continue; // স্টিকার/ইমেজ/echo ইভেন্ট বাদ

        await handleIncomingOrderMessage({
          shopId: connection.shopId,
          messageText: text,
          source: "FACEBOOK",
          reply: (replyText) => sendFacebookMessage(pageAccessToken, senderId, replyText),
        });
      }
    }
  } catch (err) {
    console.error("❌ Facebook Webhook Processing Error:", err);
  }
});

// =======================================================================
// 🟢 WHATSAPP CLOUD API
// =======================================================================

router.get("/whatsapp", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token && token === env.META_WEBHOOK_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

router.post("/whatsapp", async (req: Request, res: Response) => {
  res.sendStatus(200);

  if (!verifySignature(req)) {
    console.error("❌ Invalid WhatsApp webhook signature — ignoring event");
    return;
  }

  try {
    const body = req.body;
    if (body.object !== "whatsapp_business_account") return;

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) continue;

        const connection = await prisma.socialConnection.findUnique({
          where: { platform_externalId: { platform: "WHATSAPP", externalId: phoneNumberId } },
        });
        if (!connection) {
          console.warn(`⚠️ WhatsApp webhook: no shop connected for Phone Number ID ${phoneNumberId}`);
          continue;
        }

        const accessToken = decrypt(connection.accessTokenEnc);

        for (const message of value.messages ?? []) {
          const fromPhone = message.from;
          const text = message.text?.body;
          if (!fromPhone || !text) continue;

          await handleIncomingOrderMessage({
            shopId: connection.shopId,
            messageText: text,
            source: "WHATSAPP",
            reply: (replyText) => sendWhatsAppMessage(accessToken, phoneNumberId, fromPhone, replyText),
          });
        }
      }
    }
  } catch (err) {
    console.error("❌ WhatsApp Webhook Processing Error:", err);
  }
});

export default router;
