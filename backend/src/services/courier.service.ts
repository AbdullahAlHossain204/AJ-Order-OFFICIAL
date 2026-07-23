import axios from "axios";
import { env } from "../config/env";

export interface CourierCredentials {
  apiKey: string;
  secretKey: string;
}

export interface CourierBookingInput {
  invoice: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: number;
  note?: string;
}

export interface CourierBookingResult {
  success: boolean;
  consignmentId?: string;
  trackingCode?: string;
  message: string;
}

export async function bookOrderWithSteadfast(
  credentials: CourierCredentials,
  input: CourierBookingInput
): Promise<CourierBookingResult> {
  try {
    const { data } = await axios.post(
      `${env.STEADFAST_BASE_URL}/create_order`,
      {
        invoice: input.invoice,
        recipient_name: input.recipientName,
        recipient_phone: input.recipientPhone,
        recipient_address: input.recipientAddress,
        cod_amount: input.codAmount,
        note: input.note ?? "",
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

    const consignment = data?.consignment;
    if (!consignment) {
      return { success: false, message: data?.message || "Steadfast rejected the order" };
    }

    return {
      success: true,
      consignmentId: String(consignment.consignment_id),
      trackingCode: consignment.tracking_code,
      message: "Booked successfully",
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.response?.data?.message || error.message || "Steadfast API request failed",
    };
  }
}

// 🟠 Pathao stub — Pathao OAuth2 (client_id/secret -> access_token) + city/zone/area
// ID resolve করার পর অর্ডার তৈরি করে। merchant account পেলে এখানে বাস্তবায়ন করবেন।
export async function bookOrderWithPathao(
  _credentials: CourierCredentials,
  _input: CourierBookingInput
): Promise<CourierBookingResult> {
  return { success: false, message: "Pathao integration not configured yet" };
}