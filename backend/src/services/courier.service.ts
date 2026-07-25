import axios from "axios";
import { env } from "../config/env";
import { logger } from "../config/logger";

interface SteadfastCredentials {
  apiKey: string;
  secretKey: string;
  baseUrl?: string;
}

interface CreateOrderPayload {
  invoice: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: number;
  note?: string;
}

interface SteadfastConsignment {
  consignment_id: number;
  invoice: string;
  tracking_code: string;
  status: string;
}

interface SteadfastCreateOrderResponse {
  status: number;
  message?: string;
  consignment?: SteadfastConsignment;
}

/**
 * Steadfast-এ একটা নতুন কনসাইনমেন্ট (ডেলিভারি অর্ডার) তৈরি করে।
 *
 * ⚠️ গুরুত্বপূর্ণ: এই ফাংশন কোনো গ্লোবাল/শেয়ার্ড API key ব্যবহার করে না।
 * প্রতিটা কল-এ যেই শপের অর্ডার বুক করা হচ্ছে, তার নিজস্ব credentials
 * (`credentials` প্যারামিটার) পাস করতে হবে — এটা orderRoutes.ts থেকে
 * ডাটাবেজ থেকে decrypt করে আনা হয়।
 *
 * Docs (community-maintained, Steadfast পাবলিক ডকস দেয় না সরাসরি):
 * POST https://portal.steadfast.com.bd/api/v1/create_order
 */
export async function createSteadfastOrder(
  credentials: SteadfastCredentials,
  payload: CreateOrderPayload
): Promise<SteadfastConsignment> {
  if (!credentials.apiKey || !credentials.secretKey) {
    throw new Error(
      "Steadfast credentials পাওয়া যায়নি — Courier Settings থেকে আপনার নিজের API Key ও Secret Key যোগ করুন"
    );
  }

  const baseUrl = credentials.baseUrl || env.STEADFAST_BASE_URL;

  const response = await axios.post<SteadfastCreateOrderResponse>(
    `${baseUrl}/create_order`,
    {
      invoice: payload.invoice,
      recipient_name: payload.recipientName,
      recipient_phone: payload.recipientPhone,
      recipient_address: payload.recipientAddress,
      cod_amount: payload.codAmount,
      note: payload.note ?? "",
    },
    {
      headers: {
        "Api-Key": credentials.apiKey,
        "Secret-Key": credentials.secretKey,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  if (response.data.status !== 200 || !response.data.consignment) {
    logger.error({ response: response.data }, "❌ Steadfast create_order ব্যর্থ হয়েছে");
    throw new Error(response.data.message ?? "Steadfast থেকে অর্ডার তৈরি করা যায়নি");
  }

  logger.info(
    `✅ Steadfast-এ কনসাইনমেন্ট তৈরি হয়েছে: ${response.data.consignment.tracking_code}`
  );

  return response.data.consignment;
}