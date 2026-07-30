"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";

// 🎯 লিস্ট পেজের জন্য প্রতিটা কাস্টমারের অর্ডার সামারি
interface CustomerSummary {
  id: string;
  name: string | null;
  phone: string | null;
  address: string | null;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [fetching, setFetching] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // 📥 ব্যাকএন্ড থেকে সব কাস্টমার + তাদের অর্ডার সামারি আনা (GET /api/v1/customers)
  const fetchCustomers = useCallback(async () => {
    try {
      setFetching(true);
      setError(null);
      const response = await apiClient.get("/customers");
      if (response.data.success) {
        setCustomers(response.data.data);
      }
    } catch (err: any) {
      console.error("Failed to fetch customers:", err);
      setError(err.message || "কাস্টমার লোড করতে সমস্যা হয়েছে");
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const formatDate = (date: string | null) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("bn-BD", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">কাস্টমার তালিকা</h1>
        <p className="text-gray-500">প্রতিটা কাস্টমারের অর্ডার হিস্ট্রি দেখতে নামে ক্লিক করুন।</p>
      </div>

      <div className="overflow-x-auto bg-white rounded-xl shadow-sm border border-gray-100">
        {fetching ? (
          <div className="p-8 text-center text-gray-500">কাস্টমার লোড হচ্ছে...</div>
        ) : error ? (
          <div className="p-8 text-center text-red-500">{error}</div>
        ) : customers.length === 0 ? (
          <div className="p-8 text-center text-gray-500">এখনো কোনো কাস্টমার নেই।</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-100 text-gray-700 uppercase font-semibold">
              <tr>
                <th className="p-4">নাম</th>
                <th className="p-4">ফোন</th>
                <th className="p-4">মোট অর্ডার</th>
                <th className="p-4">মোট খরচ</th>
                <th className="p-4">শেষ অর্ডার</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {customers.map((customer) => (
                <tr key={customer.id} className="hover:bg-gray-50 transition">
                  <td className="p-4 font-medium text-gray-900">
                    <Link
                      href={`/customers/${customer.id}`}
                      className="text-orange-600 hover:text-orange-700 hover:underline"
                    >
                      {customer.name || "নাম নেই"}
                    </Link>
                  </td>
                  <td className="p-4 text-gray-700">{customer.phone || "—"}</td>
                  <td className="p-4 text-gray-700">{customer.totalOrders}টি</td>
                  <td className="p-4 font-semibold text-gray-900">৳{customer.totalSpent.toLocaleString("bn-BD")}</td>
                  <td className="p-4 text-gray-500">{formatDate(customer.lastOrderDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
