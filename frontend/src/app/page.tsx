import OrderAnalyticsDashboard from "@/components/OrderAnalyticsDashboard";
export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50">
      <OrderAnalyticsDashboard />
    </main>
  );
}
const handleCourierBook = async (orderId: string) => {
  try {
    const response = await fetch("http://localhost:4000/api/v1/orders/courier/book", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${localStorage.getItem("token")}` // আপনার টোকেন স্টোরেজ অনুযায়ী
      },
      body: JSON.stringify({ orderIds: [orderId] })
    });
    
    const resData = await response.json();
    if (resData.success) {
      alert("অর্ডারটি সফলভাবে Steadfast-এ বুক হয়েছে! 🎉");
      // ড্যাশবোর্ড ডেটা রিফ্রেশ করার ফাংশন এখানে ডাকুন
    } else {
      alert("কুরিয়ার বুকিং ব্যর্থ হয়েছে: " + resData.message);
    }
  } catch (error) {
    console.error("Courier error:", error);
  }
};