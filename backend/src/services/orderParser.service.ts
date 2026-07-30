// 💬 কাস্টমার Messenger/WhatsApp-এ মেসেজ পাঠালে সেখান থেকে অর্ডারের তথ্য বের করার জন্য।
//
// পুরোপুরি "ফ্রি টেক্সট" থেকে AI দিয়ে অর্ডার বোঝা অনির্ভরযোগ্য (ভুল প্রোডাক্ট/দাম বসিয়ে দিতে পারে),
// তাই এখানে একটা সহজ, নির্ভরযোগ্য ফরম্যাট ব্যবহার করা হয়েছে — কাস্টমার এই ফরম্যাটে লিখলেই
// অর্ডার সরাসরি তৈরি হয়ে যাবে, ম্যানুয়াল কপি-পেস্ট লাগবে না:
//
//   Name: John Doe
//   Phone: 01712345678
//   Address: House 12, Road 4, Dhanmondi, Dhaka
//   Product: Red T-Shirt
//   Qty: 2
//   Price: 950
//
// লেবেলগুলো case-insensitive, এবং বাংলা লেবেলও (নাম/ফোন/ঠিকানা/প্রোডাক্ট) সাপোর্ট করে।

export interface ParsedOrder {
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  productName?: string;
  quantity: number;
  totalPrice: number;
}

// একই তথ্যের জন্য একাধিক লেবেল (ইংরেজি + বাংলা) match করার জন্য
const FIELD_LABELS: Record<string, string[]> = {
  name: ["name", "নাম"],
  phone: ["phone", "number", "ফোন", "নাম্বার", "মোবাইল"],
  address: ["address", "ঠিকানা"],
  product: ["product", "item", "প্রোডাক্ট", "পণ্য"],
  quantity: ["qty", "quantity", "পরিমাণ"],
  price: ["price", "amount", "total", "দাম", "মূল্য"],
};

function extractField(message: string, labels: string[]): string | undefined {
  for (const label of labels) {
    // "Label: value" — একই লাইনে, লাইনের শেষ পর্যন্ত
    const regex = new RegExp(`^\\s*${label}\\s*[:\\-]\\s*(.+)$`, "im");
    const match = message.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return undefined;
}

// বাংলাদেশি মোবাইল নম্বর মেসেজের যেকোনো জায়গা থেকে খুঁজে বের করার fallback
function extractPhoneFallback(message: string): string | undefined {
  const match = message.match(/(?:\+?88)?01[3-9]\d{8}/);
  return match?.[0]?.replace(/^\+?88/, "");
}

export function parseOrderMessage(message: string): ParsedOrder {
  const customerName = extractField(message, FIELD_LABELS.name);
  const customerPhone = extractField(message, FIELD_LABELS.phone) || extractPhoneFallback(message);
  const customerAddress = extractField(message, FIELD_LABELS.address);
  const productName = extractField(message, FIELD_LABELS.product);

  const qtyRaw = extractField(message, FIELD_LABELS.quantity);
  const priceRaw = extractField(message, FIELD_LABELS.price);

  const quantity = qtyRaw ? parseInt(qtyRaw.replace(/[^\d]/g, ""), 10) || 1 : 1;
  const totalPrice = priceRaw ? parseFloat(priceRaw.replace(/[^\d.]/g, "")) || 0 : 0;

  return { customerName, customerPhone, customerAddress, productName, quantity, totalPrice };
}

// কমপক্ষে ফোন নম্বর আর প্রোডাক্টের নাম থাকলেই অর্ডার তৈরি করা সম্ভব — বাকিগুলো (ঠিকানা, দাম) পরে ড্যাশবোর্ড থেকে এডিট করা যায়
export function isOrderMessageComplete(parsed: ParsedOrder): boolean {
  return Boolean(parsed.customerPhone && parsed.productName);
}

// ফরম্যাট না মিললে কাস্টমারকে সঠিক ফরম্যাট শিখিয়ে দেওয়ার জন্য অটো-রিপ্লাই টেক্সট
export const ORDER_FORMAT_GUIDE = [
  "অর্ডার করতে চাইলে অনুগ্রহ করে এভাবে লিখে পাঠান:",
  "",
  "Name: আপনার নাম",
  "Phone: 01XXXXXXXXX",
  "Address: আপনার ঠিকানা",
  "Product: প্রোডাক্টের নাম",
  "Qty: ১ (কতটি চান)",
].join("\n");
