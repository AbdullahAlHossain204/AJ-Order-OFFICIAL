"use client";

import { useState } from "react";
import axios from "axios";

// 🎯 ১. টাইপস্ক্রিপ্টের জন্য ইন্টারফেস ডিফাইন করা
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

interface OrderListProps {
  orders: Order[];
  fetchOrders: () => void;
}

export default function OrderList({ orders = [], fetchOrders }: OrderListProps) {
  // ২. সিলেক্টেড অর্ডার আইডিগুলো রাখার জন্য স্টেট (TypeScript Array Type সহ)
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // চেকবক্স হ্যান্ডলার
  const handleSelectOrder = (orderId: string) => {
    if (selectedOrderIds.includes(orderId)) {
      setSelectedOrderIds(selectedOrderIds.filter((id) => id !== orderId));
    } else {
      setSelectedOrderIds([...selectedOrderIds, orderId]);
    }
  };

  // 🚚 কুরিয়ারে বুক করার মেইন ফাংশন
  const handleBulkCourierBooking = async () => {
    if (selectedOrderIds.length === 0) {
      alert("দয়া করে অন্তত একটি অর্ডার সিলেক্ট করুন!");
      return;
    }

    try {
      setLoading(true);
      
      const token = localStorage.getItem("token"); // আপনার Auth টোকেন স্টোরেজ অনুযায়ী
      const response = await axios.post(
        "http://localhost:5000/api/orders/courier/book",
        { orderIds: selectedOrderIds },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        alert(`সফলভাবে ${selectedOrderIds.length}টি অর্ডার স্টেডফাস্টে বুক হয়েছে!`);
        setSelectedOrderIds([]); 
        fetchOrders(); // লিস্ট রিফ্রেশ করবে
      }
    } catch (error: any) {
      console.error("Booking error:", error);
      alert(error.response?.data?.error || "বুকিং করতে সমস্যা হয়েছে!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* 🚀 কুরিয়ার বুকিং অ্যাকশন বার */}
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
        <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-100 text-gray-700 uppercase font-semibold">
            <tr>
              <th className="p-4 w-4">নির্বাচন</th>
              <th className="p-4">অর্ডার আইডি</th>
              <th className="p-4">প্রোডাক্ট</th>
              <th className="p-4">টাকা (COD)</th>
              <th className="p-4">কুরিয়ার স্ট্যাটাস</th>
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
                
                {/* 🏷️ কুরিয়ার স্ট্যাটাস ব্যাজ */}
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}