"use client";

import { useEffect, useState, useCallback } from "react";
import { apiClient } from "@/lib/api-client";

interface Customer {
  id: string;
  name: string | null;
  phone: string | null;
}

interface Order {
  id: string;
  productName: string;
  totalPrice: number;
  trackingCode: string | null;
  courierStatus:
    | "PENDING"
    | "BOOKED"
    | "IN_TRANSIT"
    | "DELIVERED"
    | "CANCELLED"
    | "RETURNED"
    | null;
  customer?: Customer | null;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      setFetching(true);
      const { data } = await apiClient.get("/orders/report");
      setOrders(data.data || []);
    } catch (error) {
      console.error("Failed to fetch orders:", error);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleBulkCourierBooking = async () => {
    if (selectedOrderIds.length === 0) {
      alert("দয়া করে অন্তত একটি অর্ডার সিলেক্ট করুন!");
      return;
    }

    try {
      setLoading(true);
      const { data } = await apiClient.post("/orders/courier/book", {
        orderIds: selectedOrderIds,
        provider: "STEADFAST",
      });

      alert(data.message);
      setSelectedOrderIds([]);
      fetchOrders();
    } catch (error: any) {
      alert(error.message || "বুকিং করতে সমস্যা হয়েছে!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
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
          {loading ? "বুকিং হচ্ছে..." : `🚚 কুরিয়ারে বুক করুন (${selectedOrderIds.length})`}
        </button>
      </div>

      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-100 text-gray-700 uppercase font-semibold">
            <tr>
              <th className="p-4 w-4">নির্বাচন</th>
              <th className="p-4">অর্ডার আইডি</th>
              <th className="p-4">প্রোডাক্ট</th>
              <th className="p-4">টাকা (COD)</th>
              <th className="p-4">ট্র্যাকিং কোড</th>
              <th className="p-4">কুরিয়ার স্ট্যাটাস</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {fetching ? (
              <tr>
                <td colSpan={6} className="p-4 text-center text-gray-500">
                  লোড হচ্ছে...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4 text-center text-gray-500">
                  কোনো অর্ডার পাওয়া যায়নি
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50 transition">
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
                  <td className="p-4 text-gray-700">{order.trackingCode || "—"}</td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        order.courierStatus === "DELIVERED"
                          ? "bg-green-100 text-green-800"
                          : order.courierStatus === "BOOKED"
                          ? "bg-blue-100 text-blue-800"
                          : order.courierStatus === "IN_TRANSIT"
                          ? "bg-purple-100 text-purple-800"
                          : order.courierStatus === "CANCELLED" || order.courierStatus === "RETURNED"
                          ? "bg-red-100 text-red-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {order.courierStatus || "NOT BOOKED"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}