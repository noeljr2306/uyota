import {
  ActorType,
  OrderStatus,
  TrancheType,
  TransactionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertValidTransition } from "./state-machine";
import { initiateMilestoneTransfer } from "@/lib/paystack/client";

/**
 * Releases Stage 2 (Proof-of-Work tranche) and transitions order to DISPATCHED.
 * Safe to call from both manual buyer approval and 24h QStash timer.
 */
export async function releaseStage2Milestone(params: {
  orderId: string;
  actorType: ActorType;
  reason: string;
}) {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { vendor: true },
  });

  if (!order) throw new Error("Order not found.");

  // Idempotency guard: if already moved past STAGE_2_REVIEW (or DISPUTED), exit cleanly
  if (order.status !== OrderStatus.STAGE_2_REVIEW) {
    return { skipped: true, currentStatus: order.status };
  }

  const stage2AmountKobo = Math.floor(
    (order.vendorNetTotalKobo * order.stage2Pct) / 100
  );
  const idempotencyKey = `ord_${order.id}_STAGE_2_PROOF`;

  await prisma.$transaction(async (tx) => {
    assertValidTransition(order.status, OrderStatus.DISPATCHED);

    if (stage2AmountKobo > 0) {
      await tx.ledgerTransaction.create({
        data: {
          orderId: order.id,
          tranche: TrancheType.STAGE_2_PROOF,
          amountKobo: stage2AmountKobo,
          status: TransactionStatus.PROCESSING,
          idempotencyKey,
          gatewayReference: idempotencyKey,
          destinationAccount: order.vendor.accountNumber,
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.DISPATCHED,
        stage2ReviewEndsAt: null,
      },
    });

    await tx.orderStateLog.create({
      data: {
        orderId: order.id,
        fromStatus: OrderStatus.STAGE_2_REVIEW,
        toStatus: OrderStatus.DISPATCHED,
        actorType: params.actorType,
        reason: params.reason,
      },
    });
  });

  // Trigger Paystack Stage 2 transfer outside transaction
  if (order.vendor.paystackRecipientCode && stage2AmountKobo > 0) {
    try {
      const transfer = await initiateMilestoneTransfer({
        amountKobo: stage2AmountKobo,
        recipientCode: order.vendor.paystackRecipientCode,
        reference: idempotencyKey,
        reason: `Uyota Stage 2 Proof-of-Work Payout - ${order.title}`,
      });

      await prisma.ledgerTransaction.update({
        where: { idempotencyKey },
        data: { rawGatewayPayload: transfer as object },
      });
    } catch (err) {
      await prisma.ledgerTransaction.update({
        where: { idempotencyKey },
        data: {
          status: TransactionStatus.FAILED,
          rawGatewayPayload: {
            error:
              err instanceof Error ? err.message : "Stage 2 transfer failed",
          },
        },
      });
    }
  }

  return { skipped: false, currentStatus: OrderStatus.DISPATCHED };
}

/**
 * Releases Stage 3 (Final settlement tranche), marks order COMPLETED,
 * and increments the vendor's public Fulfillment Score metrics.
 */
export async function releaseStage3FinalSettlement(params: {
  orderId: string;
  actorType: ActorType;
  reason: string;
}) {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { vendor: true },
  });

  if (!order) throw new Error("Order not found.");

  // Idempotency guard: if already COMPLETED or DISPUTED, exit cleanly
  if (order.status !== OrderStatus.DELIVERY_WINDOW) {
    return { skipped: true, currentStatus: order.status };
  }

  // Stage 3 absorbs any 1-kobo remainder from Stage 1 and Stage 2
  const stage1AmountKobo = Math.floor(
    (order.vendorNetTotalKobo * order.stage1Pct) / 100
  );
  const stage2AmountKobo = Math.floor(
    (order.vendorNetTotalKobo * order.stage2Pct) / 100
  );
  const stage3AmountKobo =
    order.vendorNetTotalKobo - stage1AmountKobo - stage2AmountKobo;
  const idempotencyKey = `ord_${order.id}_STAGE_3_FINAL`;

  const deliveredTimestamp = order.deliveredAt ?? new Date();
  const wasOnTime = deliveredTimestamp <= order.deliveryDeadline;

  await prisma.$transaction(async (tx) => {
    assertValidTransition(order.status, OrderStatus.COMPLETED);

    if (stage3AmountKobo > 0) {
      await tx.ledgerTransaction.create({
        data: {
          orderId: order.id,
          tranche: TrancheType.STAGE_3_FINAL,
          amountKobo: stage3AmountKobo,
          status: TransactionStatus.PROCESSING,
          idempotencyKey,
          gatewayReference: idempotencyKey,
          destinationAccount: order.vendor.accountNumber,
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.COMPLETED,
        deliveryWindowEndsAt: null,
      },
    });

    await tx.vendor.update({
      where: { id: order.vendorId },
      data: {
        completedOrdersCount: { increment: 1 },
        ...(wasOnTime ? { onTimeDeliveriesCount: { increment: 1 } } : {}),
      },
    });

    await tx.orderStateLog.create({
      data: {
        orderId: order.id,
        fromStatus: OrderStatus.DELIVERY_WINDOW,
        toStatus: OrderStatus.COMPLETED,
        actorType: params.actorType,
        reason: params.reason,
      },
    });
  });

  if (order.vendor.paystackRecipientCode && stage3AmountKobo > 0) {
    try {
      const transfer = await initiateMilestoneTransfer({
        amountKobo: stage3AmountKobo,
        recipientCode: order.vendor.paystackRecipientCode,
        reference: idempotencyKey,
        reason: `Uyota Stage 3 Final Settlement - ${order.title}`,
      });

      await prisma.ledgerTransaction.update({
        where: { idempotencyKey },
        data: { rawGatewayPayload: transfer as object },
      });
    } catch (err) {
      await prisma.ledgerTransaction.update({
        where: { idempotencyKey },
        data: {
          status: TransactionStatus.FAILED,
          rawGatewayPayload: {
            error:
              err instanceof Error ? err.message : "Stage 3 transfer failed",
          },
        },
      });
    }
  }

  return { skipped: false, currentStatus: OrderStatus.COMPLETED };
}
