"use server";

import { z } from "zod";
import { OrderStatus, TrancheType, TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { initializeOrderCheckout } from "@/lib/paystack/client";

const InitiateCheckoutSchema = z.object({
  orderSlug: z.string().min(4),
  buyerEmail: z
    .string()
    .email("Please enter a valid email address for your receipt"),
  specsAccepted: z.literal(true, {
    errorMap: () => ({
      message: "You must confirm the locked order specifications first.",
    }),
  }),
});

export async function initiateBuyerCheckout(rawInput: unknown) {
  const parsed = InitiateCheckoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid checkout request.",
    };
  }

  const { orderSlug, buyerEmail } = parsed.data;

  const order = await prisma.order.findUnique({
    where: { slug: orderSlug },
    include: { vendor: true },
  });

  if (!order) {
    return { success: false, error: "Order link not found." };
  }

  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    return {
      success: false,
      error: `This order is already in ${order.status} status and cannot be paid again.`,
    };
  }

  // Deterministic reference per payment attempt (allows clean retries if buyer closes Paystack modal)
  const attemptSuffix = Date.now().toString(36);
  const paymentReference = `uyota_${order.id}_${attemptSuffix}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  try {
    // 1. Record buyer spec confirmation & email
    await prisma.order.update({
      where: { id: order.id },
      data: {
        buyerEmail: buyerEmail.trim(),
        specsConfirmedByBuyer: true,
        specsConfirmedAt: new Date(),
      },
    });

    // 2. Log pending collection in ledger
    await prisma.ledgerTransaction.create({
      data: {
        orderId: order.id,
        tranche: TrancheType.BUYER_COLLECTION,
        amountKobo: order.totalChargeKobo,
        status: TransactionStatus.PENDING,
        idempotencyKey: paymentReference,
        gatewayReference: paymentReference,
      },
    });

    // 3. Initialize Paystack transaction
    const checkout = await initializeOrderCheckout({
      email: buyerEmail.trim(),
      amountKobo: order.totalChargeKobo,
      reference: paymentReference,
      callbackUrl: `${appUrl}/o/${order.slug}?payment=verifying`,
      metadata: {
        orderId: order.id,
        orderSlug: order.slug,
        vendorId: order.vendorId,
        buyerName: order.buyerName,
      },
    });

    return {
      success: true,
      authorizationUrl: checkout.authorization_url,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not start payment session.";
    return { success: false, error: message };
  }
}
