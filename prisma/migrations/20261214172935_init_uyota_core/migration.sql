-- CreateEnum
CREATE TYPE "KycTier" AS ENUM ('UNVERIFIED', 'VERIFIED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('DRAFT', 'PENDING_PAYMENT', 'FUNDED_STAGE_1', 'IN_PRODUCTION', 'STAGE_2_REVIEW', 'DISPATCHED', 'DELIVERY_WINDOW', 'COMPLETED', 'DISPUTED', 'RESOLVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FeeBearer" AS ENUM ('VENDOR', 'BUYER', 'SPLIT');

-- CreateEnum
CREATE TYPE "TrancheType" AS ENUM ('BUYER_COLLECTION', 'STAGE_1_DEPOSIT', 'STAGE_2_PROOF', 'STAGE_3_FINAL', 'BUYER_REFUND');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "ProofStage" AS ENUM ('STAGE_2_PROOF', 'STAGE_3_DISPATCH', 'DISPUTE_EVIDENCE');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('SYSTEM', 'VENDOR', 'BUYER', 'ADMIN');

-- CreateTable
CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "bio" TEXT,
    "instagramHandle" TEXT,
    "tiktokHandle" TEXT,
    "bankCode" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "accountName" TEXT,
    "paystackRecipientCode" TEXT,
    "kycTier" "KycTier" NOT NULL DEFAULT 'UNVERIFIED',
    "bvnVerified" BOOLEAN NOT NULL DEFAULT false,
    "cacNumber" TEXT,
    "completedOrdersCount" INTEGER NOT NULL DEFAULT 0,
    "onTimeDeliveriesCount" INTEGER NOT NULL DEFAULT 0,
    "disputedOrdersCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerPhone" TEXT NOT NULL,
    "buyerEmail" TEXT,
    "specsConfirmedByBuyer" BOOLEAN NOT NULL DEFAULT false,
    "specsConfirmedAt" TIMESTAMP(3),
    "title" TEXT NOT NULL,
    "description" TEXT,
    "specsJson" JSONB NOT NULL,
    "deliveryDeadline" TIMESTAMP(3) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "stage2ReviewEndsAt" TIMESTAMP(3),
    "deliveryWindowEndsAt" TIMESTAMP(3),
    "disputeWindowEndsAt" TIMESTAMP(3),
    "itemAmountKobo" INTEGER NOT NULL,
    "platformFeeKobo" INTEGER NOT NULL,
    "gatewayFeeKobo" INTEGER NOT NULL,
    "totalChargeKobo" INTEGER NOT NULL,
    "vendorNetTotalKobo" INTEGER NOT NULL,
    "feeBearer" "FeeBearer" NOT NULL DEFAULT 'SPLIT',
    "stage1Pct" INTEGER NOT NULL DEFAULT 40,
    "stage2Pct" INTEGER NOT NULL DEFAULT 30,
    "stage3Pct" INTEGER NOT NULL DEFAULT 30,
    "courierName" TEXT,
    "waybillNumber" TEXT,
    "dispatchedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderMilestoneProof" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "stage" "ProofStage" NOT NULL,
    "submittedBy" "ActorType" NOT NULL,
    "mediaUrls" TEXT[],
    "notes" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderMilestoneProof_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerTransaction" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "tranche" "TrancheType" NOT NULL,
    "amountKobo" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "gatewayReference" TEXT,
    "destinationAccount" TEXT,
    "rawGatewayPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderStateLog" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "actorType" "ActorType" NOT NULL,
    "actorId" TEXT,
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStateLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_email_key" ON "Vendor"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_phone_key" ON "Vendor"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_handle_key" ON "Vendor"("handle");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_paystackRecipientCode_key" ON "Vendor"("paystackRecipientCode");

-- CreateIndex
CREATE INDEX "Vendor_handle_idx" ON "Vendor"("handle");

-- CreateIndex
CREATE UNIQUE INDEX "Order_slug_key" ON "Order"("slug");

-- CreateIndex
CREATE INDEX "Order_vendorId_status_idx" ON "Order"("vendorId", "status");

-- CreateIndex
CREATE INDEX "Order_slug_idx" ON "Order"("slug");

-- CreateIndex
CREATE INDEX "OrderMilestoneProof_orderId_stage_idx" ON "OrderMilestoneProof"("orderId", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerTransaction_idempotencyKey_key" ON "LedgerTransaction"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerTransaction_gatewayReference_key" ON "LedgerTransaction"("gatewayReference");

-- CreateIndex
CREATE INDEX "LedgerTransaction_orderId_tranche_idx" ON "LedgerTransaction"("orderId", "tranche");

-- CreateIndex
CREATE INDEX "OrderStateLog_orderId_createdAt_idx" ON "OrderStateLog"("orderId", "createdAt");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderMilestoneProof" ADD CONSTRAINT "OrderMilestoneProof_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerTransaction" ADD CONSTRAINT "LedgerTransaction_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStateLog" ADD CONSTRAINT "OrderStateLog_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
