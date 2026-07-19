'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

interface Order {
  createdAt?: string;
  totalPrice?: number | string;
}

interface SalesChartProps {
  orders?: Order[];
}

export default function SalesChart({ orders = [] }: SalesChartProps) {
  const chartData = orders.reduce((acc: any[], order) => {
    const date = new Date(order.createdAt || Date.now()).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
    
    const existing = acc.find((item) => item.date === date);
    if (existing) {
      existing.sales += Number(order.totalPrice || 0);
      existing.orders += 1;
    } else {
      acc.push({
        date,
        sales: Number(order.totalPrice || 0),
        orders: 1
      });
    }
    return acc;
  }, []).slice(-7);

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 my-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">📈 Sales & Orders Analytics (Last 7 Days)</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
            <XAxis dataKey="date" stroke="#6B7280" fontSize={12} />
            <YAxis stroke="#6B7280" fontSize={12} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb' }}
              formatter={(value: any) => [`৳${value}`, 'Sales']}
            />
            <Area 
              type="monotone" 
              dataKey="sales" 
              stroke="#4F46E5" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorSales)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}