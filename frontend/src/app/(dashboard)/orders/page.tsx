"use client";

import { useState, useEffect, useCallback } from "react";
import { apiClient } from "@/lib/api-client";

// 🎯 টাইপস্ক্রিপ্টের জন্য ইন্টারফেস ডিফাইন করা
interface Customer {
  id: string;
  name: string | null;
  phone: string | null;
}

interface Order {
  id: string;
  productName: string;
  totalPrice: number;
  courierStatus: "BOOKED" | "DELIVERED" | "IN_TRANSIT" | "CANCELLED" | null;
  customer?: Customer | null;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [fetching, setFetching] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);

  // 📥 ব্যাকএন্ড থেকে অর্ডার লিস্ট আনা (GET /api/v1/orders/report)
  // apiClient ব্যবহার করা হচ্ছে যাতে Zustand auth store-এর টোকেন
  // স্বয়ংক্রিয়ভাবে Authorization header-এ যোগ হয়
  const fetchOrders = useCallback(async () => {
    try {
      setFetching(true);
      const response = await apiClient.get("/orders/report");
      if (response.data.success) {
        setOrders(response.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch orders:", error);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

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

  // চেকবক্স হ্যান্ডলার
  const handleSelectOrder = (orderId: string) => {
    if (selectedOrderIds.includes(orderId)) {
      setSelectedOrderIds(selectedOrderIds.filter((id) => id !== orderId));
    } else {
      setSelectedOrderIds([...selectedOrderIds, orderId]);
    }
  };

  // 🚚 কুরিয়ারে বুক করার মেইন ফাংশন
  //
  // ⚠️ নোট: /orders/courier/book এন্ডপয়েন্টটা ব্যাকএন্ডে এখনো তৈরি করা হয়নি
  // (orderRoutes.ts-এ শুধু /report, POST /, PATCH /:id, DELETE /:id আছে)।
  // এই ফাংশনটা এখন সঠিক apiClient (auth token + base URL ঠিকঠাক) ব্যবহার
  // করছে, কিন্তু আসল কুরিয়ার-বুকিং রুট বানানোর আগ পর্যন্ত এটা 404 দেবে।
  const handleBulkCourierBooking = async () => {
    if (selectedOrderIds.length === 0) {
      alert("দয়া করে অন্তত একটি অর্ডার সিলেক্ট করুন!");
      return;
    }

    try {
      setLoading(true);

      const response = await apiClient.post("/orders/courier/book", {
        orderIds: selectedOrderIds,
      });

      if (response.data.success) {
        alert(`সফলভাবে ${selectedOrderIds.length}টি অর্ডার স্টেডফাস্টে বুক হয়েছে!`);
        setSelectedOrderIds([]);
        fetchOrders(); // লিস্ট রিফ্রেশ করবে
      }
    } catch (error: any) {
      console.error("Booking error:", error);
      alert(error.message || "বুকিং করতে সমস্যা হয়েছে! (এই ফিচার এখনো ব্যাকএন্ডে বানানো হয়নি)");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* 🚀 কুরিয়ার বুকিং অ্যাকশন বার */}
      <div className="flex justify-between items-center mb-4 bg-white p-4 rounded-lg shadow-sm">
        <h2 className="text-xl font-bold text-gray-800">অর্ডার ম্যানেজমেন্ট</h2>

        <button
          onClick={handleBulkCourierBooking}
          disabled={loading || selectedOrderIds.length === 0}
          className={`px-4 py-2 rounded-md font-medium text-white transition-all ${
            selectedOrderIds.length > 0
              ? "bg-orange-500 hover:bg-orange-600 shadow"
              : "bg-gray-300 cursor-not-allowed"
          }`}
        >
          {loading ? "বুকিং হচ্ছে..." : `🚚 Steadfast-এ বুক করুন (${selectedOrderIds.length})`}
        </button>
      </div>

      {/* 📊 অর্ডার টেবিল */}
      <div className="overflow-x-auto bg-white rounded-lg shadow">
        {fetching ? (
          <div className="p-8 text-center text-gray-500">অর্ডার লোড হচ্ছে...</div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-gray-500">এখনো কোনো অর্ডার নেই।</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-100 text-gray-700 uppercase font-semibold">
              <tr>
                <th className="p-4 w-4">নির্বাচন</th>
                <th className="p-4">অর্ডার আইডি</th>
                <th className="p-4">প্রোডাক্ট</th>
                <th className="p-4">টাকা (COD)</th>
                <th className="p-4">কুরিয়ার স্ট্যাটাস</th>
                <th className="p-4">WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {orders.map((order: Order) => (
                <tr key={order.id} className="hover:bg-gray-50 transition">
                  {/* চেকবক্স */}
                  <td className="p-4">
                    <input
                      type="checkbox"
                      checked={selectedOrderIds.includes(order.id)}
                      onChange={() => handleSelectOrder(order.id)}
                      className="w-4 h-4 text-orange-500 border-gray-300 rounded focus:ring-orange-400"
                    />
                  </td>

                  <td className="p-4 font-mono text-xs text-gray-500">{order.id.slice(0, 8)}...</td>
                  <td className="p-4 font-medium text-gray-900">{order.productName}</td>
                  <td className="p-4 text-gray-700">৳{order.totalPrice}</td>

                  {/* 🏷️ কুরিয়ার স্ট্যাটাস ব্যাজ */}
                  <td className="p-4">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      order.courierStatus === "DELIVERED" ? "bg-green-100 text-green-800" :
                      order.courierStatus === "BOOKED" ? "bg-blue-100 text-blue-800" :
                      order.courierStatus === "IN_TRANSIT" ? "bg-purple-100 text-purple-800" :
                      order.courierStatus === "CANCELLED" ? "bg-red-100 text-red-800" :
                      "bg-gray-100 text-gray-600"
                    }`}>
                      {order.courierStatus || "NOT BOOKED"}
                    </span>
                  </td>

                  {/* 💬 WhatsApp One-Click Send — সম্পূর্ণ ফ্রি, কোনো API খরচ নেই */}
                  <td className="p-4">
                    {(() => {
                      const link = buildWhatsAppLink(order);
                      if (!link) {
                        return <span className="text-xs text-gray-400">নম্বর নেই</span>;
                      }
                      return (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-green-500 hover:bg-green-600 transition-all shadow-sm"
                        >
                          💬 মেসেজ পাঠান
                        </a>
                      );
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}