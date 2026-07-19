import { Worker } from "bullmq";
import { connection } from "../lib/queue";

export const worker = new Worker(
  "order-tasks",
  async (job) => {
    const { type, data } = job.data;
    console.log(`⏳ Processing job in background: ${job.id} | Type: ${type}`);

    switch (type) {
      case "SEND_SMS":
        console.log(`📱 Sending SMS to ${data.phone}: "Your order ${data.orderId} is confirmed!"`);
        break;
      case "GENERATE_INVOICE":
        console.log(`📄 PDF Invoice generated for Order ID: ${data.orderId}`);
        break;
      case "COURIER_CALL":
        console.log(`🚚 Booking Courier API for Order ID: ${data.orderId}`);
        break;
    }
  },
  { connection, concurrency: 5 }
);

worker.on("completed", (job) => console.log(`✅ Job ${job.id} completed!`));
worker.on("failed", (job, err) => console.error(`🚨 Job ${job?.id} failed: ${err.message}`));