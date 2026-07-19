import { Queue } from "bullmq";
import { connection } from "../lib/queue";

export const taskQueue = new Queue("order-tasks", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
    removeOnComplete: true,
  },
});