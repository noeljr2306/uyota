import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ActorType,
  OrderStatus,
  TrancheType,
  TransactionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertValidTransition } from "@/lib/escrow/state-machine";
import { initiateMilestoneTransfer } from "@/lib/paystack/client";

function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signatureHeader) return false;

  const computedHash = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");

  const expected = Buffer.from(computedHash, "utf8");
  const received = Buffer.from(signatureHeader, "utf8");

  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyPaystackSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  let event: {
    event: string;
    data: Record<string, unknown>;
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON payload" },
      { status: 400 }
    );
  }

  // ==========================================
  // 1. BUYER PAYMENT CONFIRMED (charge.success)
  // ==========================================
  if (event.event === "charge.success") {
    const data = event.data as {
      reference?: string;
      amount?: number;
      metadata?: { orderId?: string };
    };

    const orderId = data.metadata?.orderId;
    const reference = data.reference;
    const paidAmountKobo = data.amount;

    if (!orderId || !reference || typeof paidAmountKobo !== "number") {
      return NextResponse.json({
        received: true,
        ignored: "Missing order metadata",
      });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { vendor: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotency check: if already funded or beyond, acknowledge immediately
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      return NextResponse.json({ received: true, status: "already_processed" });
    }

    // Verify exact kobo amount paid matches locked order total
    if (paidAmountKobo < order.totalChargeKobo) {
      await prisma.orderStateLog.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: order.status,
          actorType: ActorType.SYSTEM,
          reason: `Underpayment detected: paid ${paidAmountKobo} kobo vs expected ${order.totalChargeKobo} kobo.`,
          metadata: { reference },
        },
      });
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
    }

    // Calculate Stage 1 material deposit in kobo
    const stage1AmountKobo = Math.floor(
      (order.vendorNetTotalKobo * order.stage1Pct) / 100
    );
    const stage1IdempotencyKey = `ord_${order.id}_STAGE_1_DEPOSIT`;

    // Atomic state update + ledger entries
    await prisma.$transaction(async (tx) => {
      assertValidTransition(order.status, OrderStatus.FUNDED_STAGE_1);

      // Mark collection successful
      await tx.ledgerTransaction.upsert({
        where: { idempotencyKey: reference },
        update: {
          status: TransactionStatus.SUCCESS,
          rawGatewayPayload: data as object,
        },
        create: {
          orderId: order.id,
          tranche: TrancheType.BUYER_COLLECTION,
          amountKobo: paidAmountKobo,
          status: TransactionStatus.SUCCESS,
          idempotencyKey: reference,
          gatewayReference: reference,
          rawGatewayPayload: data as object,
        },
      });

      // Create Stage 1 payout ledger record (PROCESSING)
      await tx.ledgerTransaction.create({
        data: {
          orderId: order.id,
          tranche: TrancheType.STAGE_1_DEPOSIT,
          amountKobo: stage1AmountKobo,
          status: TransactionStatus.PROCESSING,
          idempotencyKey: stage1IdempotencyKey,
          gatewayReference: stage1IdempotencyKey,
          destinationAccount: order.vendor.accountNumber,
        },
      });

      // Transition Order to FUNDED_STAGE_1
      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.FUNDED_STAGE_1 },
      });

      await tx.orderStateLog.create({
        data: {
          orderId: order.id,
          fromStatus: OrderStatus.PENDING_PAYMENT,
          toStatus: OrderStatus.FUNDED_STAGE_1,
          actorType: ActorType.SYSTEM,
          reason: `Buyer payment confirmed (${reference}). Releasing Stage 1 material deposit (${order.stage1Pct}%).`,
        },
      });
    });

    // Trigger external Paystack Transfer outside DB transaction
    if (order.vendor.paystackRecipientCode && stage1AmountKobo > 0) {
      try {
        const transfer = await initiateMilestoneTransfer({
          amountKobo: stage1AmountKobo,
          recipientCode: order.vendor.paystackRecipientCode,
          reference: stage1IdempotencyKey,
          reason: `Uyota Stage 1 Material Deposit - ${order.title}`,
        });

        await prisma.ledgerTransaction.update({
          where: { idempotencyKey: stage1IdempotencyKey },
          data: { rawGatewayPayload: transfer as object },
        });
      } catch (err) {
        // Keep status PROCESSING or mark FAILED for retry without rolling back buyer's payment state
        await prisma.ledgerTransaction.update({
          where: { idempotencyKey: stage1IdempotencyKey },
          data: {
            status: TransactionStatus.FAILED,
            rawGatewayPayload: {
              error:
                err instanceof Error ? err.message : "Transfer trigger failed",
            },
          },
        });
      }
    }

    return NextResponse.json({ received: true });
  }

  // ==========================================
  // 2. MILESTONE PAYOUT SETTLED (transfer.success / transfer.failed)
  // ==========================================
  if (event.event === "transfer.success" || event.event === "transfer.failed") {
    const data = event.data as { reference?: string };
    const reference = data.reference;

    if (reference) {
      const nextStatus =
        event.event === "transfer.success"
          ? TransactionStatus.SUCCESS
          : TransactionStatus.FAILED;

      await prisma.ledgerTransaction.updateMany({
        where: { idempotencyKey: reference },
        data: {
          status: nextStatus,
          rawGatewayPayload: data as object,
        },
      });
    }

    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}
