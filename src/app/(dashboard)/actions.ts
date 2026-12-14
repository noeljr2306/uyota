"use server";

import { revalidatePath } from "next/cache";
import { nanoid } from "nanoid";
import { ActorType, OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CreateOrderSchema } from "@/lib/escrow/types";
import { calculateEscrowBreakdown } from "@/lib/escrow/calculator";
import {
  createTransferRecipient,
  listNigerianBanks,
  resolveBankAccount,
} from "@/lib/paystack/client";

/**
 * Temporary helper until auth session (Phase 5) is wired up:
 * Fetches the seeded test vendor (`krove-studio`).
 */
export async function getActiveVendor() {
  const vendor = await prisma.vendor.findUnique({
    where: { handle: "krove-studio" },
  });
  if (!vendor) {
    throw new Error(
      "Active vendor not found. Run `npx tsx prisma/seed.ts` first."
    );
  }
  return vendor;
}

/**
 * Resolves a bank account and registers the vendor as a Paystack Transfer Recipient.
 */
export async function saveVendorPayoutAccount(input: {
  bankCode: string;
  accountNumber: string;
}) {
  const vendor = await getActiveVendor();

  if (!/^\d{10}$/.test(input.accountNumber)) {
    return {
      success: false,
      error: "Account number must be exactly 10 digits.",
    };
  }

  try {
    // 1. Resolve account name via Paystack
    const resolved = await resolveBankAccount(
      input.accountNumber,
      input.bankCode
    );
    const banks = await listNigerianBanks();
    const bankName =
      banks.find((b) => b.code === input.bankCode)?.name ?? "Nigerian Bank";

    // 2. Register Paystack transfer recipient
    const recipient = await createTransferRecipient({
      name: resolved.account_name,
      accountNumber: resolved.account_number,
      bankCode: input.bankCode,
      metadata: {
        vendorId: vendor.id,
        businessName: vendor.businessName,
      },
    });

    // 3. Persist on Vendor record
    await prisma.vendor.update({
      where: { id: vendor.id },
      data: {
        bankCode: input.bankCode,
        bankName,
        accountNumber: resolved.account_number,
        accountName: resolved.account_name,
        paystackRecipientCode: recipient.recipient_code,
      },
    });

    revalidatePath("/settings");
    revalidatePath("/orders/new");

    return {
      success: true,
      accountName: resolved.account_name,
      bankName,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to verify bank account.";
    return { success: false, error: message };
  }
}

/**
 * Creates a spec-locked escrow order and returns the shareable checkout URL.
 */
export async function createEscrowOrder(rawInput: unknown) {
  const vendor = await getActiveVendor();

  if (!vendor.paystackRecipientCode) {
    return {
      success: false,
      error:
        "Please link and verify your payout bank account before creating an order link.",
    };
  }

  const parsed = CreateOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid order details.",
    };
  }

  const data = parsed.data;
  const itemAmountKobo = Math.round(data.itemAmountNaira * 100);

  try {
    const breakdown = calculateEscrowBreakdown({
      itemAmountKobo,
      feeBearer: data.feeBearer,
      stage1Pct: data.stage1Pct,
      stage2Pct: data.stage2Pct,
      stage3Pct: data.stage3Pct,
      vendorKycTier: vendor.kycTier,
      vendorCompletedOrders: vendor.completedOrdersCount,
    });

    const slug = nanoid(8).toLowerCase();

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          slug,
          vendorId: vendor.id,
          buyerName: data.buyerName.trim(),
          buyerPhone: data.buyerPhone.trim(),
          buyerEmail: data.buyerEmail?.trim() || null,
          title: data.title.trim(),
          description: data.description?.trim() || null,
          specsJson: data.specs,
          deliveryDeadline: data.deliveryDeadline,
          status: OrderStatus.PENDING_PAYMENT,
          itemAmountKobo: breakdown.itemAmountKobo,
          platformFeeKobo: breakdown.platformFeeKobo,
          gatewayFeeKobo: breakdown.gatewayFeeKobo,
          totalChargeKobo: breakdown.totalChargeKobo,
          vendorNetTotalKobo: breakdown.vendorNetTotalKobo,
          feeBearer: data.feeBearer,
          stage1Pct: data.stage1Pct,
          stage2Pct: data.stage2Pct,
          stage3Pct: data.stage3Pct,
        },
      });

      await tx.orderStateLog.create({
        data: {
          orderId: created.id,
          fromStatus: null,
          toStatus: OrderStatus.PENDING_PAYMENT,
          actorType: ActorType.VENDOR,
          actorId: vendor.id,
          reason: "Order created and specifications locked.",
        },
      });

      return created;
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    revalidatePath("/orders");

    return {
      success: true,
      orderId: order.id,
      slug: order.slug,
      checkoutUrl: `${appUrl}/o/${order.slug}`,
      breakdown,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create order.";
    return { success: false, error: message };
  }
}
