-- CreateEnum
CREATE TYPE "SocialPlatform" AS ENUM ('FACEBOOK', 'WHATSAPP');

-- CreateTable
CREATE TABLE "social_connections" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "platform" "SocialPlatform" NOT NULL,
    "externalId" TEXT NOT NULL,
    "accessTokenEnc" TEXT NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "social_connections_shopId_idx" ON "social_connections"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "social_connections_platform_externalId_key" ON "social_connections"("platform", "externalId");

-- AddForeignKey
ALTER TABLE "social_connections" ADD CONSTRAINT "social_connections_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
