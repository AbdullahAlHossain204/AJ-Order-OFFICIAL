import { Request, Response } from "express";
import { prisma } from "../lib/prisma"; // আপনার Prisma পথ অনুযায়ী পরিবর্তন করুন

export const handleSteadfastWebhook = async (req: Request, res: Response) => {
  try {
    const { consignment_id, status, tracking_code } = req.body;

    if (!consignment_id && !tracking_code) {
      return res.status(400).json({ success: false, message: "Invalid payload" });
    }

    // Steadfast status mapping
    let mappedStatus: "DELIVERED" | "RETURNED" | "IN_TRANSIT" | "CANCELLED" = "IN_TRANSIT";
    
    if (status === "delivered") mappedStatus = "DELIVERED";
    else if (status === "partial_delivered" || status === "cancelled") mappedStatus = "RETURNED";
    else if (status === "hold") mappedStatus = "IN_TRANSIT";

    // ডাটাবেজে অর্ডার আপডেট
    await prisma.order.updateMany({
      where: {
        OR: [
          { consignmentId: String(consignment_id) },
          { trackingCode: String(tracking_code) }
        ]
      },
      data: {
        courierStatus: mappedStatus
      }
    });

    return res.status(200).json({ success: true, message: "Status updated successfully" });
  } catch (error) {
    console.error("Webhook Error:", error);
    return res.status(500).json({ success: false, error: "Internal Server Error" });
  }
};