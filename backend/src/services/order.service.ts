import prisma from "../prismaClient";

export const getOrderReportService = async (range: string, userId?: string) => {
  const now = new Date();
  let startDate = new Date();

  // ১. ইউজার কোন রেঞ্জ চাচ্ছে সেই অনুযায়ী শুরুর সময় (startDate) ফিক্স করা
  if (range === "day") {
    startDate.setHours(0, 0, 0, 0);
  } else if (range === "week") {
    const currentDay = now.getDay();
    const diff = now.getDate() - currentDay + (currentDay === 0 ? -6 : 1);
    startDate = new Date(now.setDate(diff));
    startDate.setHours(0, 0, 0, 0);
  } else if (range === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    startDate.setHours(0, 0, 0, 0);
  } else {
    // 📌 (prisma.order as any) ব্যবহার করা হলো যাতে TypeScript টাইপ ক্যাশ নিয়ে ঝামেলা না করে
    return await (prisma.order as any).findMany({
      where: {
        ...(userId ? { userId } : {}),
      },
      include: {
        customer: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  // ২. নির্দিষ্ট ইউজার ও তারিখের রেঞ্জ অনুযায়ী ফিল্টার
  const orders = await (prisma.order as any).findMany({
    where: {
      ...(userId ? { userId } : {}),
      createdAt: {
        gte: startDate,
        lte: new Date(),
      },
    },
    include: {
      customer: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return orders;
};