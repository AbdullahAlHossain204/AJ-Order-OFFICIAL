"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import toast, { Toaster } from "react-hot-toast";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface Customer {
  id: string;
  name?: string | null;
  phone?: string | null;
  address?: string | null;
}

export interface Order {
  id: string;
  customerId?: string | null;
  productName: string;
  quantity: number;
  totalPrice: number;
  status: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "UNCERTAIN" | "COMPLETED";
  source: "FACEBOOK" | "WHATSAPP" | "WEBSITE" | "INSTAGRAM" | "MANUAL";
  note?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: Customer;
}

export type FilterKey = "day" | "week" | "month";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "day", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
];

const API_BASE = "http://localhost:4000/api/v1/orders";
const SETTINGS_API_BASE = "http://localhost:4000/api/v1/settings";
const CUSTOMERS_API_BASE = "http://localhost:4000/api/v1/customers";

const getAuthToken = () => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token") || localStorage.getItem("accessToken");
};

function formatBDT(amount: number): string {
  const n = Number(amount) || 0;
  return `৳${n.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200",
  SHIPPED: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  UNCERTAIN: "bg-gray-100 text-gray-700",
};

const SOURCE_STYLES: Record<string, string> = {
  FACEBOOK: "bg-[#EEF4FF] text-[#0E5FCB]",
  WHATSAPP: "bg-emerald-50 text-emerald-700",
  WEBSITE: "bg-slate-100 text-slate-700",
  INSTAGRAM: "bg-fuchsia-50 text-fuchsia-700",
  MANUAL: "bg-amber-50 text-amber-800",
};

function SourceBadge({ source }: { source: string }) {
  const cls = SOURCE_STYLES[source] || "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${cls}`}>
      {source}
    </span>
  );
}

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="flex-1 min-w-[200px] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums" style={{ color: accent }}>
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-slate-400">{sub}</p> : null}
    </div>
  );
}

export default function OrderAnalyticsDashboard() {
  const router = useRouter();

  const handleLogout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    toast.success("লগআউট সফল হয়েছে!");
    router.push("/login");
  }, [router]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      toast.error("অনুগ্রহ করে আগে লগইন করুন!");
      router.push("/login");
    }
  }, [router]);

  const [filter, setFilter] = useState<FilterKey>("day");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [_error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formData, setFormData] = useState({
    productName: "",
    quantity: 1,
    totalPrice: "",
    source: "FACEBOOK",
    customerName: "",
    customerPhone: "",
    customerAddress: "",
  });

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [rawText, setRawText] = useState("");

  // 🚚 Courier Settings (প্রতিটা শপ নিজের Steadfast API Key/Secret Key কানেক্ট করে)
  const [isCourierSettingsOpen, setIsCourierSettingsOpen] = useState<boolean>(false);
  const [courierConnected, setCourierConnected] = useState<boolean>(false);
  const [courierMaskedKey, setCourierMaskedKey] = useState<string | null>(null);
  const [courierApiKeyInput, setCourierApiKeyInput] = useState("");
  const [courierSecretKeyInput, setCourierSecretKeyInput] = useState("");
  const [courierSaving, setCourierSaving] = useState(false);
  const [courierLoadingStatus, setCourierLoadingStatus] = useState(false);

  const fetchCourierSettings = useCallback(async () => {
    const token = getAuthToken();
    try {
      setCourierLoadingStatus(true);
      const res = await fetch(`${SETTINGS_API_BASE}/courier`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setCourierConnected(json.data.connected);
        setCourierMaskedKey(json.data.maskedApiKey);
      }
    } catch (_err) {
      // চুপচাপ ব্যর্থ হবে — settings modal খোলার সময় আবার চেষ্টা হবে
    } finally {
      setCourierLoadingStatus(false);
    }
  }, []);

  const openCourierSettings = () => {
    setIsCourierSettingsOpen(true);
    fetchCourierSettings();
  };

  const handleSaveCourierSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courierApiKeyInput.trim() || !courierSecretKeyInput.trim()) {
      toast.error("API Key এবং Secret Key দুটোই দিন!");
      return;
    }

    const token = getAuthToken();
    setCourierSaving(true);
    try {
      const res = await fetch(`${SETTINGS_API_BASE}/courier`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          apiKey: courierApiKeyInput.trim(),
          secretKey: courierSecretKeyInput.trim(),
        }),
      });
      const json = await res.json();

      if (json.success) {
        toast.success("Steadfast অ্যাকাউন্ট কানেক্ট হয়েছে! 🎉");
        setCourierApiKeyInput("");
        setCourierSecretKeyInput("");
        fetchCourierSettings();
      } else {
        toast.error(json.error || "সেভ করতে সমস্যা হয়েছে!");
      }
    } catch (_err) {
      toast.error("সার্ভারে যোগাযোগ করতে সমস্যা হয়েছে!");
    } finally {
      setCourierSaving(false);
    }
  };

  const handleDisconnectCourier = async () => {
    if (!confirm("Steadfast অ্যাকাউন্ট ডিসকানেক্ট করতে চান?")) return;
    const token = getAuthToken();
    try {
      const res = await fetch(`${SETTINGS_API_BASE}/courier`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        toast.success("ডিসকানেক্ট করা হয়েছে!");
        setCourierConnected(false);
        setCourierMaskedKey(null);
      }
    } catch (_err) {
      toast.error("ডিসকানেক্ট করতে সমস্যা হয়েছে!");
    }
  };

  // 💬 Social Settings (Facebook Messenger + WhatsApp — /settings/social API অনুযায়ী)
  interface SocialStatus { connected: boolean; pageId?: string; phoneNumberId?: string; label?: string | null }
  const [isSocialSettingsOpen, setIsSocialSettingsOpen] = useState<boolean>(false);
  const [socialLoadingStatus, setSocialLoadingStatus] = useState(false);
  const [facebookStatus, setFacebookStatus] = useState<SocialStatus>({ connected: false });
  const [whatsappStatus, setWhatsappStatus] = useState<SocialStatus>({ connected: false });

  const [fbPageIdInput, setFbPageIdInput] = useState("");
  const [fbTokenInput, setFbTokenInput] = useState("");
  const [fbLabelInput, setFbLabelInput] = useState("");
  const [fbSaving, setFbSaving] = useState(false);

  const [waPhoneIdInput, setWaPhoneIdInput] = useState("");
  const [waTokenInput, setWaTokenInput] = useState("");
  const [waLabelInput, setWaLabelInput] = useState("");
  const [waSaving, setWaSaving] = useState(false);

  const fetchSocialSettings = useCallback(async () => {
    const token = getAuthToken();
    try {
      setSocialLoadingStatus(true);
      const res = await fetch(`${SETTINGS_API_BASE}/social`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setFacebookStatus(json.data.facebook);
        setWhatsappStatus(json.data.whatsapp);
      }
    } catch (_err) {
      // চুপচাপ ব্যর্থ হবে — modal খোলার সময় আবার চেষ্টা হবে
    } finally {
      setSocialLoadingStatus(false);
    }
  }, []);

  const openSocialSettings = () => {
    setIsSocialSettingsOpen(true);
    fetchSocialSettings();
  };

  const handleSaveFacebook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbPageIdInput.trim() || !fbTokenInput.trim()) {
      toast.error("Page ID এবং Page Access Token দুটোই দিন!");
      return;
    }
    const token = getAuthToken();
    setFbSaving(true);
    try {
      const res = await fetch(`${SETTINGS_API_BASE}/social/facebook`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          pageId: fbPageIdInput.trim(),
          pageAccessToken: fbTokenInput.trim(),
          label: fbLabelInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Facebook Page কানেক্ট হয়েছে! 🎉");
        setFbPageIdInput("");
        setFbTokenInput("");
        setFbLabelInput("");
        fetchSocialSettings();
      } else {
        toast.error(json.error || "সেভ করতে সমস্যা হয়েছে!");
      }
    } catch (_err) {
      toast.error("সার্ভারে যোগাযোগ করতে সমস্যা হয়েছে!");
    } finally {
      setFbSaving(false);
    }
  };

  const handleSaveWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waPhoneIdInput.trim() || !waTokenInput.trim()) {
      toast.error("Phone Number ID এবং Access Token দুটোই দিন!");
      return;
    }
    const token = getAuthToken();
    setWaSaving(true);
    try {
      const res = await fetch(`${SETTINGS_API_BASE}/social/whatsapp`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumberId: waPhoneIdInput.trim(),
          accessToken: waTokenInput.trim(),
          label: waLabelInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("WhatsApp নাম্বার কানেক্ট হয়েছে! 🎉");
        setWaPhoneIdInput("");
        setWaTokenInput("");
        setWaLabelInput("");
        fetchSocialSettings();
      } else {
        toast.error(json.error || "সেভ করতে সমস্যা হয়েছে!");
      }
    } catch (_err) {
      toast.error("সার্ভারে যোগাযোগ করতে সমস্যা হয়েছে!");
    } finally {
      setWaSaving(false);
    }
  };

  const handleDisconnectSocial = async (platform: "facebook" | "whatsapp") => {
    const label = platform === "facebook" ? "Facebook Page" : "WhatsApp নাম্বার";
    if (!confirm(`${label} ডিসকানেক্ট করতে চান?`)) return;
    const token = getAuthToken();
    try {
      const res = await fetch(`${SETTINGS_API_BASE}/social/${platform}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        toast.success("ডিসকানেক্ট করা হয়েছে!");
        if (platform === "facebook") setFacebookStatus({ connected: false });
        else setWhatsappStatus({ connected: false });
      }
    } catch (_err) {
      toast.error("ডিসকানেক্ট করতে সমস্যা হয়েছে!");
    }
  };

  // 📜 Customer Order History (কাস্টমারে ক্লিক করলে তার সব পুরনো অর্ডার দেখা)
  interface CustomerHistoryData {
    customer: Customer & { createdAt?: string };
    orders: Order[];
    stats: { totalOrders: number; totalSpent: number; lastOrderDate: string | null };
  }
  const [isCustomerHistoryOpen, setIsCustomerHistoryOpen] = useState<boolean>(false);
  const [customerHistoryLoading, setCustomerHistoryLoading] = useState<boolean>(false);
  const [customerHistoryData, setCustomerHistoryData] = useState<CustomerHistoryData | null>(null);
  const [customerHistoryError, setCustomerHistoryError] = useState<string | null>(null);

  const openCustomerHistory = async (customerId: string) => {
    setIsCustomerHistoryOpen(true);
    setCustomerHistoryLoading(true);
    setCustomerHistoryError(null);
    setCustomerHistoryData(null);

    const token = getAuthToken();
    try {
      // 🐛 আগে এটা /orders/customer/:id/history কল করতো, যেটা এখন আর নেই —
      // customerRoutes.ts-এ নতুন GET /customers/:id ব্যবহার করা হচ্ছে (ফ্ল্যাট রেসপন্স শেপ)
      const res = await fetch(`${CUSTOMERS_API_BASE}/${customerId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();

      if (json.success) {
        const d = json.data;
        setCustomerHistoryData({
          customer: { id: d.id, name: d.name, phone: d.phone, address: d.address },
          orders: d.orders || [],
          stats: {
            totalOrders: d.totalOrders,
            totalSpent: d.totalSpent,
            lastOrderDate: d.lastOrderDate,
          },
        });
      } else {
        setCustomerHistoryError(json.error || "কাস্টমার হিস্ট্রি লোড করতে সমস্যা হয়েছে");
      }
    } catch (_err) {
      setCustomerHistoryError("সার্ভারে যোগাযোগ করতে সমস্যা হয়েছে");
    } finally {
      setCustomerHistoryLoading(false);
    }
  };

  const handleParseText = () => {
    if (!rawText.trim()) {
      toast.error("দয়া করে মেসেজ বা টেক্সট পেস্ট করুন!");
      return;
    }

    const phoneMatch = rawText.match(/01\d{9}/);
    const nameMatch = rawText.match(/(?:name|নাম)\s*[:=-]?\s*([a-zA-Z\u0980-\u09FF\s]+)/i);

    let extractedPrice = "";
    const rawPriceMatch =
      rawText.match(/(?:дам|price|টাকা|tk|৳)\s*[:=-]?\s*([\d\u09E6-\u09EF]+)/i) ||
      rawText.match(/([\d\u09E6-\u09EF]+)\s*(?:tk|taka|টাকা)/i);

    if (rawPriceMatch) {
      const bnDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
      extractedPrice = rawPriceMatch[1].replace(/[\u09E6-\u09EF]/g, (w) =>
        bnDigits.indexOf(w).toString()
      );
    }

    let detectedProduct = "";
    const productMatch =
      rawText.match(/(?:product|প্রোডাক্ট|আইটেম)\s*[:=-]?\s*([a-zA-Z\u0980-\u09FF\s]+)/i) ||
      rawText.match(/(?:একটি|১টি|1ti|one)\s+([a-zA-Z\u0980-\u09FF\s]+?)\s+(?:অর্ডার|নিতে|চাই)/i);

    if (productMatch) {
      detectedProduct = productMatch[1].trim().split("\n")[0];
    }

    setFormData((prev) => ({
      ...prev,
      customerPhone: phoneMatch ? phoneMatch[0] : prev.customerPhone,
      customerName: nameMatch ? nameMatch[1].trim().split("\n")[0] : prev.customerName,
      totalPrice: extractedPrice || prev.totalPrice,
      productName: detectedProduct || prev.productName,
    }));

    toast.success("মেসেজ থেকে তথ্য নেওয়া সফল হয়েছে! ✨");
  };

  const fetchReport = useCallback(async (activeFilter: FilterKey) => {
    setLoading(true);
    setError(null);
    const token = getAuthToken();

    try {
      const res = await fetch(`${API_BASE}/report?filter=${activeFilter}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.status === 401) {
        toast.error("সেশনের মেয়াদ শেষ! আবার লগইন করুন।");
        handleLogout();
        return;
      }

      if (!res.ok) throw new Error(`Server responded with ${res.status}`);
      const json = await res.json();
      if (!json.success) throw new Error("Request did not succeed.");
      setOrders(Array.isArray(json.data) ? json.data : []);
    } catch (_err: any) {
      setError("Can't reach the server.");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    fetchReport(filter);
  }, [filter, fetchReport]);

  const handleCourierBook = async (orderId: string) => {
    const token = getAuthToken();
    const targetOrder = orders.find(o => o.id === orderId);

    if (!targetOrder?.customer?.phone) {
      toast.error("কাস্টমারের ফোন নাম্বার ছাড়া কুরিয়ারে বুক করা সম্ভব নয়!");
      return;
    }

    try {
      toast.loading("কুরিয়ারে বুকিং পাঠানো হচ্ছে...", { id: "courier-loading" });
      const response = await fetch(`${API_BASE}/courier/book`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderIds: [orderId] }),
      });

      const resData = await response.json();
      toast.dismiss("courier-loading");

      if (response.ok && resData.success) {
        toast.success("অর্ডারটি সফলভাবে Steadfast-এ বুক হয়েছে! 🎉");
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: "SHIPPED" as any } : o))
        );
        fetchReport(filter);
      } else {
        toast.error(`কুরিয়ার বুকিং ব্যর্থ হয়েছে: ${resData.message || "Unknown error"}`);
      }
    } catch (error) {
      toast.dismiss("courier-loading");
      console.error("Courier error:", error);
      toast.error("কুরিয়ার সার্ভারে যোগাযোগ করতে সমস্যা হয়েছে!");
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    const token = getAuthToken();
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus as any } : o))
    );

    try {
      const res = await fetch(`${API_BASE}/${orderId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) throw new Error("Failed to update status on server");
      toast.success("অর্ডারের স্ট্যাটাস আপডেট হয়েছে!");
    } catch (err: any) {
      toast.error(`স্ট্যাটাস আপডেট ব্যর্থ হয়েছে: ${err.message}`);
      fetchReport(filter);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAuthToken();

    if (!formData.productName.trim()) {
      toast.error("দয়া করে প্রোডাক্টের নাম লিখুন!");
      return;
    }

    if (!formData.totalPrice || Number(formData.totalPrice) <= 0) {
      toast.error("সঠি টোটাল প্রাইস লিখুন!");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (res.status === 401) {
        toast.error("সেশনের মেয়াদ শেষ! পুনরায় লগইন করুন।");
        handleLogout();
        return;
      }

      if (!res.ok) throw new Error("Failed to create order");
      const json = await res.json();

      if (json.success) {
        setIsModalOpen(false);
        setRawText("");
        setFormData({
          productName: "",
          quantity: 1,
          totalPrice: "",
          source: "FACEBOOK",
          customerName: "",
          customerPhone: "",
          customerAddress: "",
        });
        toast.success("অর্ডারটি সফলভাবে সেভ হয়েছে! 🎉");
        fetchReport(filter);
      }
    } catch (_err) {
      toast.error("অর্ডার তৈরি করতে সমস্যা হয়েছে!");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    const token = getAuthToken();

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/${editingOrder.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productName: editingOrder.productName,
          quantity: editingOrder.quantity,
          totalPrice: editingOrder.totalPrice,
          source: editingOrder.source,
          customerName: editingOrder.customer?.name,
          customerPhone: editingOrder.customer?.phone,
          customerAddress: editingOrder.customer?.address,
        }),
      });

      if (!res.ok) throw new Error("Failed to update order");
      const json = await res.json();

      if (json.success) {
        setEditingOrder(null);
        toast.success("অর্ডার আপডেট করা হয়েছে!");
        fetchReport(filter);
      }
    } catch (_err) {
      toast.error("অর্ডার আপডেট করতে সমস্যা হয়েছে!");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to delete this order?")) return;
    const token = getAuthToken();

    try {
      const res = await fetch(`${API_BASE}/${orderId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error("Failed to delete order");

      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      toast.success("অর্ডারটি ডিলিট করা হয়েছে!");
    } catch (_err) {
      toast.error("অর্ডার ডিলিট করতে সমস্যা হয়েছে!");
    }
  };

  // 📱 বাংলাদেশি ফোন নম্বরকে wa.me-এর জন্য standardize করা (880 দিয়ে শুরু, +/স্পেস/ড্যাশ ছাড়া)
  const normalizeBdPhone = (phone: string): string => {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("880")) return digits;
    if (digits.startsWith("0")) return `88${digits}`;
    return `880${digits}`;
  };

  // 💬 অর্ডারের তথ্য দিয়ে wa.me লিংক বানানো (কোনো টাকা লাগে না, Meta/Twilio-এর সাহায্য ছাড়াই)
  const buildWhatsAppLink = (order: Order): string | null => {
    if (!order.customer?.phone) return null;

    const number = normalizeBdPhone(order.customer.phone);
    const shortId = order.id.slice(0, 8).toUpperCase();
    const name = order.customer.name ? `${order.customer.name}, ` : "";

    const message =
      `${name}আপনার অর্ডার #${shortId} কনফার্ম হয়েছে।\n` +
      `প্রোডাক্ট: ${order.productName}\n` +
      `মোট: ৳${order.totalPrice}\n\n` +
      `ধন্যবাদ আমাদের সাথে থাকার জন্য! 🙏`;

    return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
  };

  const handlePrintInvoice = (order: Order) => {
    const printWindow = window.open("", "_blank", "width=600,height=700");
    if (!printWindow) return toast.error("Please allow popups for printing invoice");

    printWindow.document.write(`
      <html>
        <head>
          <title>Invoice #${order.id.slice(0, 8)}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #333; }
            .header { text-align: center; border-bottom: 2px solid #eee; padding-bottom: 10px; }
            .title { font-size: 24px; font-weight: bold; margin: 0; color: #4F46E5; }
            .details { margin-top: 20px; font-size: 14px; }
            .table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .table th { background-color: #f8f8f8; }
            .total { font-weight: bold; font-size: 16px; text-align: right; margin-top: 20px; }
            .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #777; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">AJ ORDER AI</h1>
            <p style="margin: 5px 0;">Cash Memo / Customer Invoice</p>
            <p style="font-size: 12px; color: #666;">Date: ${new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
          <div class="details">
            <p><strong>Invoice ID:</strong> #${order.id.slice(0, 8)}</p>
            <p><strong>Customer Name:</strong> ${order.customer?.name || "N/A"}</p>
            <p><strong>Phone:</strong> ${order.customer?.phone || "N/A"}</p>
            <p><strong>Order Source:</strong> ${order.source}</p>
          </div>
          <table class="table">
            <thead>
              <tr>
                <th>Product Description</th>
                <th style="text-align: right;">Qty</th>
                <th style="text-align: right;">Total Price</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${order.productName}</td>
                <td style="text-align: right;">${order.quantity}</td>
                <td style="text-align: right;">৳${order.totalPrice}</td>
              </tr>
            </tbody>
          </table>
          <div class="total">Total Amount Payable: ৳${order.totalPrice}</div>
          <div class="footer"><p>Thank you for shopping with us!</p></div>
          <script>window.onload = function() { window.print(); window.close(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // 🏆 Customer Loyalty/Repeat Score — বর্তমানে লোড হওয়া সব অর্ডার থেকেই হিসেব করা হয়
  // (আলাদা কোনো API কল লাগে না, existing orders ডাটা থেকেই বের করা যায়)
  const customerOrderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach((o) => {
      if (o.customer?.id) {
        counts[o.customer.id] = (counts[o.customer.id] || 0) + 1;
      }
    });
    return counts;
  }, [orders]);

  const getLoyaltyBadge = (orderCount: number): { label: string; className: string } | null => {
    if (orderCount >= 5) {
      return { label: "👑 VIP", className: "bg-amber-100 text-amber-700 border border-amber-200" };
    }
    if (orderCount >= 2) {
      return { label: "⭐ Regular", className: "bg-indigo-100 text-indigo-700 border border-indigo-200" };
    }
    return null; // প্রথমবার অর্ডার করা কাস্টমারের জন্য কোনো ব্যাজ দেখানো হয় না
  };

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customer?.phone?.includes(searchTerm);

    const matchesStatus =
      selectedStatus === "ALL" || order.status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  // 🐛 আগে filter (Today/This Week/This Month) বাটন শুধু লেবেল বদলাতো, আসলে
  // কোনো ডাটা ফিল্টার করতো না। এখন সেটা ঠিক করে সত্যিকারের date-range filtering করা হলো।
  const periodFilteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return orders.filter((o) => {
      const created = new Date(o.createdAt);
      if (filter === "day") return created >= startOfToday;
      if (filter === "week") return created >= startOfWeek;
      if (filter === "month") return created >= startOfMonth;
      return true;
    });
  }, [orders, filter]);

  const totalOrders = periodFilteredOrders.length;
  const totalRevenue = periodFilteredOrders.reduce((sum, o) => sum + (Number(o.totalPrice) || 0), 0);
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // 📊 Revenue Chart — filter (day/week/month) অনুযায়ী গ্রুপ করা হয় (daily/weekly/monthly বাকেট)
  const revenueChartData = useMemo(() => {
    const buckets: Record<string, { label: string; date: Date; revenue: number }> = {};

    orders.forEach((o) => {
      const d = new Date(o.createdAt);
      let bucketDate: Date;
      let label: string;

      if (filter === "day") {
        bucketDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        label = bucketDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      } else if (filter === "week") {
        bucketDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
        label = `${bucketDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}`;
      } else {
        bucketDate = new Date(d.getFullYear(), d.getMonth(), 1);
        label = bucketDate.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
      }

      const key = bucketDate.toISOString();
      if (!buckets[key]) buckets[key] = { label, date: bucketDate, revenue: 0 };
      buckets[key].revenue += Number(o.totalPrice) || 0;
    });

    return Object.values(buckets)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(-14) // সাম্প্রতিক সর্বোচ্চ ১৪টা বাকেট
      .map((b) => ({ label: b.label, revenue: b.revenue }));
  }, [orders, filter]);

  // 🏆 Top Selling Products — বাতিল হওয়া অর্ডার বাদ দিয়ে revenue অনুযায়ী সাজানো
  const topProducts = useMemo(() => {
    const map: Record<string, { name: string; qty: number; revenue: number }> = {};
    orders.forEach((o) => {
      if (o.status === "CANCELLED") return;
      const key = o.productName || "Unknown";
      if (!map[key]) map[key] = { name: key, qty: 0, revenue: 0 };
      map[key].qty += Number(o.quantity) || 0;
      map[key].revenue += Number(o.totalPrice) || 0;
    });
    return Object.values(map)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders]);

  // ⏰ Peak Order Time — দিনের কোন ঘণ্টায় সবচেয়ে বেশি অর্ডার আসে
  const peakHourInfo = useMemo(() => {
    const hourCounts = new Array(24).fill(0);
    orders.forEach((o) => {
      const hour = new Date(o.createdAt).getHours();
      hourCounts[hour] += 1;
    });
    const data = hourCounts.map((count, hour) => ({ hour: `${hour.toString().padStart(2, "0")}:00`, count }));
    const peak = data.reduce((max, cur) => (cur.count > max.count ? cur : max), data[0]);
    return { data, peakHourLabel: peak && peak.count > 0 ? peak.hour : "—" };
  }, [orders]);

  // ❌ Cancellation Rate
  const cancellationRate = useMemo(() => {
    if (orders.length === 0) return 0;
    const cancelled = orders.filter((o) => o.status === "CANCELLED").length;
    return (cancelled / orders.length) * 100;
  }, [orders]);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
      <Toaster position="top-right" />
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Order Analytics</h1>
            <p className="text-sm text-slate-500">Live order performance and management dashboard.</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleLogout}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-100 transition"
            >
              Logout 🏃‍♂️
            </button>

            <button
              onClick={openCourierSettings}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition"
            >
              🚚 Courier Settings
            </button>

            <button
              onClick={openSocialSettings}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition"
            >
              💬 Messenger & WhatsApp
            </button>

            <button
              onClick={() => setIsModalOpen(true)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition"
            >
              + Create Order
            </button>

            <div className="inline-flex rounded-xl bg-slate-200/60 p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                    filter === f.key
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-4">
          <KpiCard label="Total Orders" value={totalOrders.toLocaleString()} sub={FILTERS.find((f) => f.key === filter)?.label} />
          <KpiCard label="Total Revenue" value={formatBDT(totalRevenue)} accent="#0E7C7B" />
          <KpiCard label="Average Order Value" value={formatBDT(avgOrderValue)} accent="#B7791F" />
          <KpiCard
            label="VIP Customers"
            value={Object.values(customerOrderCounts).filter((c) => c >= 5).length.toLocaleString()}
            sub="৫+ বার অর্ডার করেছেন"
            accent="#B45309"
          />
        </div>

        {/* 📈 ANALYTICS SECTION */}
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Revenue Trend Chart — filter (Today/Week/Month) অনুযায়ী granularity বদলায় */}
          <div className="lg:col-span-2 rounded-2xl bg-white p-5 shadow-sm border border-slate-100">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">
              📈 Revenue Trend ({FILTERS.find((f) => f.key === filter)?.label} view)
            </h3>
            <div className="h-64 w-full">
              {revenueChartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  এখনো পর্যাপ্ত ডাটা নেই
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueChartData}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#fff", borderRadius: "8px", border: "1px solid #e5e7eb" }}
                      formatter={(value: any) => [`৳${value}`, "Revenue"]}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#4F46E5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRevenue)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Top Selling Products */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-100">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">🏆 Top Selling Products</h3>
            {topProducts.length === 0 ? (
              <p className="text-sm text-slate-400">এখনো কোনো ডাটা নেই</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((p, i) => (
                  <div key={p.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-slate-400 w-4">{i + 1}</span>
                      <span className="text-sm text-slate-700 truncate">{p.name}</span>
                    </div>
                    <div className="text-right shrink-0 pl-2">
                      <p className="text-sm font-semibold text-slate-800">৳{p.revenue.toLocaleString()}</p>
                      <p className="text-[11px] text-slate-400">{p.qty} বিক্রি</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Peak Order Time */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-100">
            <h3 className="text-sm font-semibold text-slate-700 mb-1">⏰ Peak Order Time</h3>
            <p className="text-xs text-slate-400 mb-3">
              সবচেয়ে বেশি অর্ডার আসে: <span className="font-semibold text-indigo-600">{peakHourInfo.peakHourLabel}</span>-এর আশেপাশে
            </p>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={peakHourInfo.data}>
                  <XAxis dataKey="hour" stroke="#94A3B8" fontSize={9} interval={2} />
                  <YAxis stroke="#94A3B8" fontSize={10} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#fff", borderRadius: "8px", border: "1px solid #e5e7eb" }}
                    formatter={(value: any) => [value, "অর্ডার"]}
                  />
                  <Bar dataKey="count" fill="#0E7C7B" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Cancellation Rate */}
          <div className="lg:col-span-2 rounded-2xl bg-white p-5 shadow-sm border border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-700">❌ Cancellation Rate</h3>
              <p className="text-xs text-slate-400 mt-1">মোট অর্ডারের মধ্যে যেগুলো ক্যান্সেল হয়েছে তার হার</p>
            </div>
            <div className="text-right">
              <p className={`text-2xl font-bold ${cancellationRate > 15 ? "text-rose-600" : "text-emerald-600"}`}>
                {cancellationRate.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-400">
                {orders.filter((o) => o.status === "CANCELLED").length} / {orders.length} অর্ডার
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search by product, customer, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:outline-none shadow-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:outline-none shadow-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Total Price</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading orders...</td>
                  </tr>
                )}

                {!loading && filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">
                      No orders found matching criteria.
                    </td>
                  </tr>
                )}

                {!loading &&
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        #{order.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{order.productName}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">{order.quantity}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                        {formatBDT(order.totalPrice)}
                      </td>
                      <td className="px-4 py-3">
                        <SourceBadge source={order.source} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className={`rounded-full px-2.5 py-1 text-xs font-medium focus:outline-none cursor-pointer border-0 ${
                            STATUS_STYLES[order.status] || "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="SHIPPED">SHIPPED</option>
                          <option value="DELIVERED">DELIVERED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        {order.customer?.id ? (
                          <button
                            onClick={() => openCustomerHistory(order.customer!.id)}
                            className="text-left hover:underline decoration-indigo-400 underline-offset-2"
                            title="অর্ডার হিস্ট্রি দেখুন"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-800 hover:text-indigo-600 font-medium">{order.customer?.name || "—"}</span>
                              {(() => {
                                const badge = getLoyaltyBadge(customerOrderCounts[order.customer!.id] || 0);
                                return badge ? (
                                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${badge.className}`}>
                                    {badge.label}
                                  </span>
                                ) : null;
                              })()}
                            </div>
                            <div className="text-xs text-slate-400">{order.customer?.phone || ""}</div>
                          </button>
                        ) : (
                          <div>
                            <div className="text-slate-800">—</div>
                            <div className="text-xs text-slate-400"></div>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            title="Book Steadfast"
                            onClick={() => handleCourierBook(order.id)}
                            disabled={order.status === "SHIPPED" || order.status === "DELIVERED"}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 transition disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            🚚
                          </button>
                          <button
                            title="Print Invoice"
                            onClick={() => handlePrintInvoice(order)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 transition"
                          >
                            🧾
                          </button>
                          {/* 💬 WhatsApp One-Click Send — সম্পূর্ণ ফ্রি, কোনো API খরচ নেই */}
                          {buildWhatsAppLink(order) ? (
                            <a
                              href={buildWhatsAppLink(order)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send WhatsApp Message"
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 transition"
                            >
                              💬
                            </a>
                          ) : (
                            <span title="কাস্টমারের ফোন নম্বর নেই" className="rounded p-1 text-slate-300 cursor-not-allowed">
                              💬
                            </span>
                          )}
                          <button
                            title="Edit Order"
                            onClick={() => setEditingOrder(order)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 transition"
                          >
                            ✏️
                          </button>
                          <button
                            title="Delete Order"
                            onClick={() => handleDeleteOrder(order.id)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-rose-600 transition"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* CREATE ORDER MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">Create New Order</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
              <label className="block text-xs font-semibold text-indigo-900 mb-1">
                ✨ Magic Auto-Fill (Paste Customer Message)
              </label>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  placeholder="Paste message here... e.g. Name: Tanzil, Phone: 01711223344"
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full rounded-lg border border-indigo-200 bg-white p-2 text-xs text-slate-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleParseText}
                  className="self-end rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Parse
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateOrder} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.productName}
                  onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Total Price (৳) *</label>
                  <input
                    type="number"
                    required
                    value={formData.totalPrice}
                    onChange={(e) => setFormData({ ...formData, totalPrice: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Customer Name</label>
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="017xxxxxxxx"
                    value={formData.customerPhone}
                    onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Delivery Address</label>
                <input
                  type="text"
                  placeholder="বাসা/রোড, এলাকা, থানা, জেলা"
                  value={formData.customerAddress}
                  onChange={(e) => setFormData({ ...formData, customerAddress: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">🚚 কুরিয়ারে বুক করতে হলে ঠিকানা আবশ্যক</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Order Source</label>
                <select
                  value={formData.source}
                  onChange={(e) => setFormData({ ...formData, source: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="FACEBOOK">Facebook</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="WEBSITE">Website</option>
                  <option value="INSTAGRAM">Instagram</option>
                </select>
              </div>

              <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-slate-600">Cancel</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                  {submitting ? "Saving..." : "Save Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT ORDER MODAL */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">Edit Order Details</h3>
              <button onClick={() => setEditingOrder(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleUpdateOrder} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={editingOrder.productName}
                  onChange={(e) => setEditingOrder({ ...editingOrder, productName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editingOrder.quantity}
                    onChange={(e) => setEditingOrder({ ...editingOrder, quantity: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Total Price (৳) *</label>
                  <input
                    type="number"
                    required
                    value={editingOrder.totalPrice}
                    onChange={(e) => setEditingOrder({ ...editingOrder, totalPrice: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Customer Name</label>
                  <input
                    type="text"
                    value={editingOrder.customer?.name || ""}
                    onChange={(e) => setEditingOrder({
                      ...editingOrder,
                      customer: { ...(editingOrder.customer || { id: "" }), name: e.target.value }
                    })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editingOrder.customer?.phone || ""}
                    onChange={(e) => setEditingOrder({
                      ...editingOrder,
                      customer: { ...(editingOrder.customer || { id: "" }), phone: e.target.value }
                    })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Delivery Address</label>
                <input
                  type="text"
                  placeholder="বাসা/রোড, এলাকা, থানা, জেলা"
                  value={editingOrder.customer?.address || ""}
                  onChange={(e) => setEditingOrder({
                    ...editingOrder,
                    customer: { ...(editingOrder.customer || { id: "" }), address: e.target.value }
                  })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">🚚 কুরিয়ারে বুক করতে হলে ঠিকানা আবশ্যক</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Order Source</label>
                <select
                  value={editingOrder.source}
                  onChange={(e) => setEditingOrder({ ...editingOrder, source: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="FACEBOOK">Facebook</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="WEBSITE">Website</option>
                  <option value="INSTAGRAM">Instagram</option>
                </select>
              </div>

              <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setEditingOrder(null)} className="px-4 py-2 text-sm text-slate-600">Cancel</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                  {submitting ? "Updating..." : "Update Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 🚚 COURIER SETTINGS MODAL — প্রতিটা শপ নিজের Steadfast অ্যাকাউন্ট কানেক্ট করে */}
      {isCourierSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">🚚 Courier Settings (Steadfast)</h3>
              <button onClick={() => setIsCourierSettingsOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              এখানে আপনার নিজের Steadfast অ্যাকাউন্টের API Key ও Secret Key যোগ করুন।
              এই তথ্য এনক্রিপ্ট করে সেভ থাকে এবং শুধু আপনার অর্ডার বুকিংয়েই ব্যবহার হয় —
              অন্য কোনো শপের সাথে শেয়ার হয় না।
            </p>

            {courierLoadingStatus ? (
              <p className="mt-4 text-sm text-slate-400">লোড হচ্ছে...</p>
            ) : courierConnected ? (
              <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <p className="text-sm font-medium text-emerald-800">✅ কানেক্টেড</p>
                <p className="text-xs text-emerald-700 mt-1">API Key: {courierMaskedKey}</p>
                <button
                  onClick={handleDisconnectCourier}
                  className="mt-3 text-xs font-medium text-rose-600 hover:text-rose-700"
                >
                  ডিসকানেক্ট করুন
                </button>
              </div>
            ) : (
              <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3">
                <p className="text-xs text-amber-800">⚠️ এখনো কোনো Steadfast অ্যাকাউন্ট কানেক্ট করা নেই।</p>
              </div>
            )}

            <form onSubmit={handleSaveCourierSettings} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Steadfast API Key</label>
                <input
                  type="text"
                  value={courierApiKeyInput}
                  onChange={(e) => setCourierApiKeyInput(e.target.value)}
                  placeholder="আপনার Steadfast ড্যাশবোর্ড থেকে পাওয়া API Key"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Steadfast Secret Key</label>
                <input
                  type="password"
                  value={courierSecretKeyInput}
                  onChange={(e) => setCourierSecretKeyInput(e.target.value)}
                  placeholder="আপনার Steadfast ড্যাশবোর্ড থেকে পাওয়া Secret Key"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setIsCourierSettingsOpen(false)} className="px-4 py-2 text-sm text-slate-600">
                  Close
                </button>
                <button
                  type="submit"
                  disabled={courierSaving}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  {courierSaving ? "Saving..." : "Save & Connect"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 📜 CUSTOMER ORDER HISTORY MODAL */}
      {isCustomerHistoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">📜 Customer Order History</h3>
              <button onClick={() => setIsCustomerHistoryOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            {customerHistoryLoading && (
              <p className="mt-6 text-center text-sm text-slate-400">লোড হচ্ছে...</p>
            )}

            {customerHistoryError && !customerHistoryLoading && (
              <p className="mt-6 text-center text-sm text-rose-600">{customerHistoryError}</p>
            )}

            {customerHistoryData && !customerHistoryLoading && (
              <>
                {/* কাস্টমার ইনফো */}
                <div className="mt-4">
                  <div className="flex items-center gap-2">
                    <p className="text-base font-semibold text-slate-900">{customerHistoryData.customer.name || "Unknown Customer"}</p>
                    {(() => {
                      const badge = getLoyaltyBadge(customerHistoryData.stats.totalOrders);
                      return badge ? (
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${badge.className}`}>
                          {badge.label}
                        </span>
                      ) : null;
                    })()}
                  </div>
                  <p className="text-sm text-slate-500">{customerHistoryData.customer.phone}</p>
                  {customerHistoryData.customer.address && (
                    <p className="text-xs text-slate-400 mt-1">📍 {customerHistoryData.customer.address}</p>
                  )}
                  <p className="mt-2 text-xs text-indigo-600 bg-indigo-50 inline-block px-2.5 py-1 rounded-lg">
                    💡 এই কাস্টমার এখন পর্যন্ত মোট {customerHistoryData.stats.totalOrders} বার অর্ডার করেছে
                  </p>
                </div>

                {/* সামারি স্ট্যাটস */}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-indigo-50 p-3 text-center">
                    <p className="text-xs text-indigo-500 font-medium">মোট অর্ডার</p>
                    <p className="text-lg font-bold text-indigo-700">{customerHistoryData.stats.totalOrders}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3 text-center">
                    <p className="text-xs text-emerald-600 font-medium">মোট খরচ</p>
                    <p className="text-lg font-bold text-emerald-700">৳{customerHistoryData.stats.totalSpent.toLocaleString()}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3 text-center">
                    <p className="text-xs text-amber-600 font-medium">শেষ অর্ডার</p>
                    <p className="text-sm font-semibold text-amber-700">
                      {customerHistoryData.stats.lastOrderDate
                        ? new Date(customerHistoryData.stats.lastOrderDate).toLocaleDateString("bn-BD")
                        : "—"}
                    </p>
                  </div>
                </div>

                {/* পুরনো অর্ডারের লিস্ট */}
                <div className="mt-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">সব অর্ডার</p>
                  {customerHistoryData.orders.length === 0 ? (
                    <p className="text-sm text-slate-400">এই কাস্টমারের কোনো অর্ডার নেই।</p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                      {customerHistoryData.orders.map((o) => (
                        <div key={o.id} className="flex items-center justify-between px-3 py-2.5">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{o.productName}</p>
                            <p className="text-xs text-slate-400">
                              {new Date(o.createdAt).toLocaleDateString("bn-BD")} · Qty {o.quantity}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-slate-800">৳{o.totalPrice}</p>
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                              o.status === "DELIVERED" ? "bg-emerald-100 text-emerald-700" :
                              o.status === "SHIPPED" ? "bg-blue-100 text-blue-700" :
                              o.status === "CANCELLED" ? "bg-rose-100 text-rose-700" :
                              "bg-slate-100 text-slate-600"
                            }`}>
                              {o.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
                  <button onClick={() => setIsCustomerHistoryOpen(false)} className="px-4 py-2 text-sm text-slate-600">
                    বন্ধ করুন
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 💬 SOCIAL SETTINGS MODAL — Facebook Messenger + WhatsApp দুটোই একসাথে */}
      {isSocialSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">💬 Messenger & WhatsApp</h3>
              <button onClick={() => setIsSocialSettingsOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              কানেক্ট করলে কাস্টমার Messenger বা WhatsApp-এ মেসেজ দিলে স্বয়ংক্রিয়ভাবে
              অর্ডার তৈরি হয়ে যাবে — কোনো কপি-পেস্ট লাগবে না।
            </p>

            <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1">Webhook Setup (একবারই করতে হবে)</p>
              <p className="text-[11px] text-slate-500">Facebook Callback URL:</p>
              <code className="block text-[11px] bg-white rounded px-2 py-1 mt-0.5 break-all">http://YOUR_DOMAIN/api/v1/webhooks/facebook</code>
              <p className="text-[11px] text-slate-500 mt-1.5">WhatsApp Callback URL:</p>
              <code className="block text-[11px] bg-white rounded px-2 py-1 mt-0.5 break-all">http://YOUR_DOMAIN/api/v1/webhooks/whatsapp</code>
              <p className="text-[11px] text-slate-400 mt-1.5">
                Meta App Dashboard-এর Webhooks সেকশনে এই URL গুলো আর আপনাদের নিজেদের META_WEBHOOK_VERIFY_TOKEN বসিয়ে সাবস্ক্রাইব করুন।
              </p>
            </div>

            {/* ---------------- FACEBOOK ---------------- */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-semibold text-slate-800">📘 Facebook Messenger</h4>

              {socialLoadingStatus ? (
                <p className="mt-2 text-sm text-slate-400">লোড হচ্ছে...</p>
              ) : facebookStatus.connected ? (
                <div className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <p className="text-sm font-medium text-emerald-800">✅ কানেক্টেড</p>
                  <p className="text-xs text-emerald-700 mt-1">Page ID: {facebookStatus.pageId}</p>
                  {facebookStatus.label && <p className="text-xs text-emerald-700">নাম: {facebookStatus.label}</p>}
                  <button
                    onClick={() => handleDisconnectSocial("facebook")}
                    className="mt-2 text-xs font-medium text-rose-600 hover:text-rose-700"
                  >
                    ডিসকানেক্ট করুন
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveFacebook} className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={fbPageIdInput}
                    onChange={(e) => setFbPageIdInput(e.target.value)}
                    placeholder="Facebook Page ID"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="password"
                    value={fbTokenInput}
                    onChange={(e) => setFbTokenInput(e.target.value)}
                    placeholder="Page Access Token"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={fbLabelInput}
                    onChange={(e) => setFbLabelInput(e.target.value)}
                    placeholder="ঐচ্ছিক নাম (যেমন: Page-এর নাম)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={fbSaving}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    {fbSaving ? "Saving..." : "Connect Facebook Page"}
                  </button>
                </form>
              )}
            </div>

            {/* ---------------- WHATSAPP ---------------- */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-semibold text-slate-800">🟢 WhatsApp Business</h4>

              {socialLoadingStatus ? (
                <p className="mt-2 text-sm text-slate-400">লোড হচ্ছে...</p>
              ) : whatsappStatus.connected ? (
                <div className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <p className="text-sm font-medium text-emerald-800">✅ কানেক্টেড</p>
                  <p className="text-xs text-emerald-700 mt-1">Phone Number ID: {whatsappStatus.phoneNumberId}</p>
                  {whatsappStatus.label && <p className="text-xs text-emerald-700">নাম: {whatsappStatus.label}</p>}
                  <button
                    onClick={() => handleDisconnectSocial("whatsapp")}
                    className="mt-2 text-xs font-medium text-rose-600 hover:text-rose-700"
                  >
                    ডিসকানেক্ট করুন
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveWhatsapp} className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={waPhoneIdInput}
                    onChange={(e) => setWaPhoneIdInput(e.target.value)}
                    placeholder="WhatsApp Phone Number ID"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="password"
                    value={waTokenInput}
                    onChange={(e) => setWaTokenInput(e.target.value)}
                    placeholder="WhatsApp Access Token"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={waLabelInput}
                    onChange={(e) => setWaLabelInput(e.target.value)}
                    placeholder="ঐচ্ছিক নাম"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={waSaving}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    {waSaving ? "Saving..." : "Connect WhatsApp"}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
              <button onClick={() => setIsSocialSettingsOpen(false)} className="px-4 py-2 text-sm text-slate-600">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}