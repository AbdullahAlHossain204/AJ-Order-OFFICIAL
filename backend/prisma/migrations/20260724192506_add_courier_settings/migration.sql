/*
  Warnings:

  - You are about to drop the column `address` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the `courier_settings` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "courier_settings" DROP CONSTRAINT "courier_settings_shopId_fkey";

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "address" TEXT;

-- AlterTable
ALTER TABLE "orders" DROP COLUMN "address";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "steadfastApiKeyEnc" TEXT,
ADD COLUMN     "steadfastSecretKeyEnc" TEXT;

-- DropTable
DROP TABLE "courier_settings";
