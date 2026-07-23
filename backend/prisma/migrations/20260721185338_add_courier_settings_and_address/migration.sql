-- CreateTable
CREATE TABLE "courier_settings" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "provider" "CourierProvider" NOT NULL DEFAULT 'STEADFAST',
    "apiKey" TEXT NOT NULL,
    "secretKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courier_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "courier_settings_shopId_key" ON "courier_settings"("shopId");

-- AddForeignKey
ALTER TABLE "courier_settings" ADD CONSTRAINT "courier_settings_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
