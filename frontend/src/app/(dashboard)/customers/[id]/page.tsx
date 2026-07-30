"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";

interface OrderHistoryItem {
  id: string;
  productName: string;
  quantity: number;
  totalPrice: number;
  status: string;
  courierStatus: string | null;
  createdAt: string;
}

interface CustomerDetail {
  id: string;
  name: string | null;
  phone: string | null;
  address: string | null;
  createdAt: string;
  orders: OrderHistoryItem[];
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
}

export default function CustomerOrderHistoryPage() {
  const params = useParams();
  const customerId = params?.id as string;

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [fetching, setFetching] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // 📥 নির্দিষ্ট কাস্টমারের বিস্তারিত + পুরো অর্ডার হিস্ট্রি আনা (GET /api/v1/customers/:id)
  const fetchCustomer = useCallback(async () => {
    if (!customerId) return;
    try {
      setFetching(true);
      setError(null);
      const response = await apiClient.get(`/customers/${customerId}`);
      if (response.data.success) {
        setCustomer(response.data.data);
      }
    } catch (err: any) {
      console.error("Failed to fetch customer:", err);
      setError(err.message || "কাস্টমারের তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setFetching(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

  const formatDate = (date: string | null) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("bn-BD", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (fetching) {
    return <div className="p-8 text-center text-gray-500">লোড হচ্ছে...</div>;
  }

  if (error || !customer) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <Link href="/customers" className="text-orange-600 hover:underline text-sm">
          ← কাস্টমার তালিকায় ফিরে যান
        </Link>
        <div className="p-8 text-center text-red-500 bg-white rounded-xl shadow-sm border border-gray-100">
          {error || "কাস্টমার পাওয়া যায়নি"}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <Link href="/customers" className="text-orange-600 hover:underline text-sm">
        ← কাস্টমার তালিকায় ফিরে যান
      </Link>

      {/* 🧑 কাস্টমার প্রোফাইল */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h1 className="text-2xl font-bold text-gray-900">{customer.name || "নাম নেই"}</h1>
        <p className="text-gray-500 mt-1">{customer.phone || "ফোন নম্বর নেই"}</p>
        {customer.address && <p className="text-gray-500 text-sm mt-1">{customer.address}</p>}
      </div>

      {/* 📊 সামারি কার্ড: মোট অর্ডার, মোট খরচ, শেষ অর্ডারের তারিখ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">মোট অর্ডার</p>
          <h3 className="text-2xl font-bold mt-1 text-gray-900">{customer.totalOrders}টি</h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">মোট খরচ</p>
          <h3 className="text-2xl font-bold mt-1 text-gray-900">
            ৳{customer.totalSpent.toLocaleString("bn-BD")}
          </h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">শেষ অর্ডারের তারিখ</p>
          <h3 className="text-2xl font-bold mt-1 text-gray-900">{formatDate(customer.lastOrderDate)}</h3>
        </div>
      </div>

      {/* 📦 পুরনো সব অর্ডারের হিস্ট্রি */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
        <div className="p-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">অর্ডার হিস্ট্রি</h2>
        </div>

        {customer.orders.length === 0 ? (
          <div className="p-8 text-center text-gray-500">এই কাস্টমারের এখনো কোনো অর্ডার নেই।</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-100 text-gray-700 uppercase font-semibold">
              <tr>
                <th className="p-4">তারিখ</th>
                <th className="p-4">প্রোডাক্ট</th>
                <th className="p-4">পরিমাণ</th>
                <th className="p-4">টাকা</th>
                <th className="p-4">স্ট্যাটাস</th>
                <th className="p-4">কুরিয়ার</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {customer.orders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50 transition">
                  <td className="p-4 text-gray-500">{formatDate(order.createdAt)}</td>
                  <td className="p-4 font-medium text-gray-900">{order.productName}</td>
                  <td className="p-4 text-gray-700">{order.quantity}</td>
                  <td className="p-4 text-gray-700">৳{order.totalPrice.toLocaleString("bn-BD")}</td>
                  <td className="p-4">
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-700">
                      {order.status}
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        order.courierStatus === "DELIVERED"
                          ? "bg-green-100 text-green-800"
                          : order.courierStatus === "BOOKED"
                          ? "bg-blue-100 text-blue-800"
                          : order.courierStatus === "IN_TRANSIT"
                          ? "bg-purple-100 text-purple-800"
                          : order.courierStatus === "CANCELLED"
                          ? "bg-red-100 text-red-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {order.courierStatus || "NOT BOOKED"}
                    </span>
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
