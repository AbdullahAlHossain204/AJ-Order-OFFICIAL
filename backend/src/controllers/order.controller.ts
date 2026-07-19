import { Request, Response } from 'express';

export const createOrder = async (req: Request, res: Response) => {
  try {
    // 💡 টার্মিনালে লগ করে দেখা ফ্রন্টএন্ড আসলে কী পাঠাচ্ছে
    console.log("🚀 FRONTEND DATA RECEIVED:", req.body);

    // Auth Middleware থেকে পাওয়া shopId / userId
    const shopId = (req as any).user?.id || (req as any).user?.userId;
    
    if (!shopId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Unauthorized: Shop/User identity not found' 
      });
    }

    // ফ্রন্টএন্ড থেকে সম্ভাব্য সব নামের ফিল্ড রিসিভ করা হচ্ছে (গরমিল এড়ানোর জন্য)
    const { 
      customerName, 
      phone, 
      productName, 
      name, 
      totalPrice, 
      price, 
      quantity, 
      qty, 
      note, 
      source, 
      address 
    } = req.body;

    // 🟢 Step A: কাস্টমার হ্যান্ডলিং (থাকলে খুঁজে বের করা, না থাকলে ক্রিয়েট করা)
    let customerId = null;
    if (phone) {
      let customer = await (req as any).db.customer.findFirst({
        where: { phone }
      });

      if (!customer) {
        customer = await (req as any).db.customer.create({
          data: {
            name: customerName || 'Unknown Customer',
            phone: phone,
          }
        });
      }
      customerId = customer.id;
    }

    // 🟢 Step B: অর্ডার ক্রিয়েট (সব ফিল্ডের জন্য নিরাপদ Fallback সহ)
    const newOrder = await (req as any).db.order.create({
      data: {
        // ফ্রন্টএন্ড productName বা name যেটা পাঠায়, সেটা না থাকলে 'Unnamed Product'
        productName: productName || name || 'Unnamed Product',
        
        // totalPrice বা price যেটা পাঠায়, সেটা না থাকলে ডিফল্ট 0 টাকা
        totalPrice: Number(totalPrice !== undefined ? totalPrice : (price !== undefined ? price : 0)),
        
        // quantity বা qty যেটা পাঠায়, সেটা না থাকলে ডিফল্ট ১টি
        quantity: Number(quantity || qty || 1),
        
        source: source || 'FACEBOOK',
        
        // ফ্রন্টএন্ড থেকে ঠিকানা না আসলেও ডাটাবেজ যেন এরর না দেয়
        address: address || 'Address not provided', 
        
        note: note || null,
        customerId,
        userId: shopId, // অর্ডার ট্র্যাকিং
      }
    });

    return res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: newOrder
    });

  } catch (error: any) {
    console.error("❌ Order Creation Error Details:", error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create order'
    });
  }
};