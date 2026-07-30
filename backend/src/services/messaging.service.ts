// 💬 Facebook Messenger / WhatsApp-এ অটো-রিপ্লাই পাঠানোর জন্য (Meta Graph API ব্যবহার করে)

const GRAPH_API_BASE = "https://graph.facebook.com/v19.0";

// Messenger-এ রিপ্লাই পাঠানো (Page Access Token দিয়ে)
export async function sendFacebookMessage(
  pageAccessToken: string,
  recipientPsid: string,
  text: string
): Promise<void> {
  const response = await fetch(`${GRAPH_API_BASE}/me/messages?access_token=${encodeURIComponent(pageAccessToken)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: { id: recipientPsid },
      message: { text },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Facebook Messenger reply failed: ${response.status} ${errBody}`);
  }
}

// WhatsApp Cloud API-তে রিপ্লাই পাঠানো (Phone Number ID + Access Token দিয়ে)
export async function sendWhatsAppMessage(
  accessToken: string,
  phoneNumberId: string,
  toPhone: string,
  text: string
): Promise<void> {
  const response = await fetch(`${GRAPH_API_BASE}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: toPhone,
      type: "text",
      text: { body: text },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`WhatsApp reply failed: ${response.status} ${errBody}`);
  }
}
