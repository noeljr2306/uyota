import { FeeBearer, KycTier } from "@prisma/client";

export interface EscrowCalculationInput {
  itemAmountKobo: number;
  feeBearer: FeeBearer;
  stage1Pct: number;
  stage2Pct: number;
  stage3Pct: number;
  vendorKycTier: KycTier;
  vendorCompletedOrders: number;
  platformFeeRate?: number; // Default 0.02 (2.0%)
}

export interface EscrowBreakdown {
  itemAmountKobo: number;
  platformFeeKobo: number;
  gatewayFeeKobo: number;
  totalFeeKobo: number;
  buyerFeeShareKobo: number;
  vendorFeeShareKobo: number;
  totalChargeKobo: number; // Charged to buyer
  vendorNetTotalKobo: number; // Total disbursed to vendor across 3 tranches
  stage1AmountKobo: number; // Material deposit
  stage2AmountKobo: number; // Proof-of-work release
  stage3AmountKobo: number; // Final delivery settlement (absorbs rounding remainder)
}

const MIN_ORDER_AMOUNT_KOBO = 1_000_000; // ₦10,000.00
const PAYSTACK_CAP_KOBO = 200_000; // ₦2,000.00
const PAYSTACK_FLAT_FEE_KOBO = 10_000; // ₦100.00
const PAYSTACK_WAIVER_THRESHOLD_KOBO = 250_000; // ₦2,500.00

/**
 * Estimates standard Nigerian local gateway collection fee (Paystack: 1.5% + ₦100, capped at ₦2,000).
 */
export function estimateGatewayFeeKobo(grossAmountKobo: number): number {
  const percentageFee = Math.round(grossAmountKobo * 0.015);
  const flatFee =
    grossAmountKobo < PAYSTACK_WAIVER_THRESHOLD_KOBO
      ? 0
      : PAYSTACK_FLAT_FEE_KOBO;
  return Math.min(percentageFee + flatFee, PAYSTACK_CAP_KOBO);
}

/**
 * Validates tranche ratios and calculates exact kobo splits for buyer checkout and vendor payouts.
 */
export function calculateEscrowBreakdown(
  input: EscrowCalculationInput
): EscrowBreakdown {
  const {
    itemAmountKobo,
    feeBearer,
    stage1Pct,
    stage2Pct,
    stage3Pct,
    vendorKycTier,
    vendorCompletedOrders,
    platformFeeRate = 0.02,
  } = input;

  // 1. Guardrail: Minimum order floor
  if (
    !Number.isInteger(itemAmountKobo) ||
    itemAmountKobo < MIN_ORDER_AMOUNT_KOBO
  ) {
    throw new Error("Order amount must be at least ₦10,000 (1,000,000 kobo).");
  }

  // 2. Guardrail: Tranche percentages must be positive integers summing to 100
  if (
    !Number.isInteger(stage1Pct) ||
    !Number.isInteger(stage2Pct) ||
    !Number.isInteger(stage3Pct) ||
    stage1Pct <= 0 ||
    stage2Pct < 0 ||
    stage3Pct <= 0 ||
    stage1Pct + stage2Pct + stage3Pct !== 100
  ) {
    throw new Error(
      "Tranche percentages must be valid integers summing to 100%."
    );
  }

  // 3. Guardrail: Tiered Stage 1 deposit cap
  const isTier1Unlocked =
    vendorKycTier === KycTier.VERIFIED && vendorCompletedOrders >= 10;
  const maxStage1Allowed = isTier1Unlocked ? 60 : 40;

  if (stage1Pct > maxStage1Allowed) {
    throw new Error(
      `Stage 1 deposit cannot exceed ${maxStage1Allowed}% for your current verification tier.`
    );
  }

  // 4. Platform & Gateway Fee Calculation
  const platformFeeKobo = Math.round(itemAmountKobo * platformFeeRate);
  const preliminaryGross =
    feeBearer === FeeBearer.BUYER
      ? itemAmountKobo + platformFeeKobo
      : feeBearer === FeeBearer.SPLIT
        ? itemAmountKobo + Math.round(platformFeeKobo / 2)
        : itemAmountKobo;

  const gatewayFeeKobo = estimateGatewayFeeKobo(preliminaryGross);
  const totalFeeKobo = platformFeeKobo + gatewayFeeKobo;

  // 5. Fee Bearer Allocation
  let buyerFeeShareKobo = 0;
  let vendorFeeShareKobo = 0;

  if (feeBearer === FeeBearer.BUYER) {
    buyerFeeShareKobo = totalFeeKobo;
  } else if (feeBearer === FeeBearer.VENDOR) {
    vendorFeeShareKobo = totalFeeKobo;
  } else {
    buyerFeeShareKobo = Math.floor(totalFeeKobo / 2);
    vendorFeeShareKobo = totalFeeKobo - buyerFeeShareKobo;
  }

  const totalChargeKobo = itemAmountKobo + buyerFeeShareKobo;
  const vendorNetTotalKobo = itemAmountKobo - vendorFeeShareKobo;

  // 6. Exact Tranche Disbursement Splits (Stage 3 absorbs any 1-kobo rounding remainder)
  const stage1AmountKobo = Math.floor((vendorNetTotalKobo * stage1Pct) / 100);
  const stage2AmountKobo = Math.floor((vendorNetTotalKobo * stage2Pct) / 100);
  const stage3AmountKobo =
    vendorNetTotalKobo - stage1AmountKobo - stage2AmountKobo;

  return {
    itemAmountKobo,
    platformFeeKobo,
    gatewayFeeKobo,
    totalFeeKobo,
    buyerFeeShareKobo,
    vendorFeeShareKobo,
    totalChargeKobo,
    vendorNetTotalKobo,
    stage1AmountKobo,
    stage2AmountKobo,
    stage3AmountKobo,
  };
}
