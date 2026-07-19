"use client";

import React from 'react';
import SalesChart from '@/components/SalesChart';

export default function DashboardPage() {
  // টেস্ট করার জন্য কিছু ফেক বা ডামি অর্ডার ডেটা
  const dummyOrders = [
    { createdAt: new Date('2026-07-04').toISOString(), totalAmount: 5000 },
    { createdAt: new Date('2026-07-05').toISOString(), totalAmount: 3500 },
    { createdAt: new Date('2026-07-06').toISOString(), totalAmount: 7000 },
    { createdAt: new Date('2026-07-07').toISOString(), totalAmount: 4200 },
    { createdAt: new Date('2026-07-08').toISOString(), totalAmount: 8500 },
    { createdAt: new Date('2026-07-09').toISOString(), totalAmount: 6000 },
    { createdAt: new Date('2026-07-10').toISOString(), totalAmount: 11000 },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Welcome back! Here is your sales overview.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">Total Sales</p>
          <h3 className="text-2xl font-bold mt-1 text-gray-900">৳৪৫,২০০</h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">Orders Today</p>
          <h3 className="text-2xl font-bold mt-1 text-gray-900">১২টি</h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">Pending Orders</p>
          <h3 className="text-2xl font-bold mt-1 text-yellow-600">৪টি</h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm font-medium text-gray-500">Completed Orders</p>
          <h3 className="text-2xl font-bold mt-1 text-green-600">৮টি</h3>
        </div>
      </div>

      {/* Sales Chart Section */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="text-xl font-semibold mb-4 text-gray-900">Sales & Orders Analytics</h2>
        <div className="h-[350px] w-full">
          <SalesChart orders={dummyOrders} />
        </div>
      </div>
    </div>
  );
}