"use server";

import { revalidatePath } from "next/cache";
import { Client } from "@upstash/qstash";
import { ActorType, OrderStatus, ProofStage } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertValidTransition } from "@/lib/escrow/state-machine";
import {
  releaseStage2Milestone,
  releaseStage3FinalSettlement,
} from "@/lib/escrow/milestones";

const qstash = new Client({
  token: process.env.QSTASH_TOKEN || "",
});

/**
 * Vendor submits Stage 2 proof-of-work media and starts the 24-hour buyer review timer.
 */
export async function submitStage2Proof(input: {
  orderSlug: string;
  mediaUrls: string[];
  notes?: string;
}) {
  if (input.mediaUrls.length === 0) {
    return {
      success: false,
      error: "Upload at least one photo or video proof.",
    };
  }

  const order = await prisma.order.findUnique({
    where: { slug: input.orderSlug },
  });
  if (!order) return { success: false, error: "Order not found." };

  // Allow submission from FUNDED_STAGE_1 or IN_PRODUCTION
  const validSourceStates: OrderStatus[] = [
    OrderStatus.FUNDED_STAGE_1,
    OrderStatus.IN_PRODUCTION,
  ];
  if (!validSourceStates.includes(order.status)) {
    return {
      success: false,
      error: `Cannot submit proof while order is ${order.status}.`,
    };
  }

  const reviewDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000); // +24 hours

  await prisma.$transaction(async (tx) => {
    await tx.orderMilestoneProof.create({
      data: {
        orderId: order.id,
        stage: ProofStage.STAGE_2_PROOF,
        submittedBy: ActorType.VENDOR,
        mediaUrls: input.mediaUrls,
        notes: input.notes?.trim() || null,
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.STAGE_2_REVIEW,
        stage2ReviewEndsAt: reviewDeadline,
      },
    });

    await tx.orderStateLog.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: OrderStatus.STAGE_2_REVIEW,
        actorType: ActorType.VENDOR,
        reason:
          "Vendor uploaded Stage 2 proof-of-work. 24-hour review window started.",
      },
    });
  });

  // Schedule 24-hour auto-release job via QStash (if configured)
  if (process.env.QSTASH_TOKEN && process.env.NEXT_PUBLIC_APP_URL) {
    await qstash.publishJSON({
      url: `${process.env.NEXT_PUBLIC_APP_URL}/api/jobs/auto-release`,
      body: { orderId: order.id, stage: "STAGE_2" },
      delay: "24h",
    });
  }

  revalidatePath(`/o/${order.slug}`);
  return { success: true };
}

/**
 * Buyer manually approves Stage 2 proof before the 24-hour timer expires.
 */
export async function approveStage2ProofByBuyer(orderSlug: string) {
  const order = await prisma.order.findUnique({ where: { slug: orderSlug } });
  if (!order) return { success: false, error: "Order not found." };

  try {
    await releaseStage2Milestone({
      orderId: order.id,
      actorType: ActorType.BUYER,
      reason: "Buyer approved Stage 2 proof-of-work.",
    });
    revalidatePath(`/o/${orderSlug}`);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to approve milestone.",
    };
  }
}

/**
 * Vendor logs waybill/dispatch details and starts the 48-hour post-delivery inspection timer.
 */
export async function markOrderDeliveredForInspection(input: {
  orderSlug: string;
  courierName: string;
  waybillNumber: string;
  packagePhotoUrls?: string[];
}) {
  const order = await prisma.order.findUnique({
    where: { slug: input.orderSlug },
  });
  if (!order) return { success: false, error: "Order not found." };

  if (order.status !== OrderStatus.DISPATCHED) {
    return {
      success: false,
      error: `Order must be in DISPATCHED state first.`,
    };
  }

  const now = new Date();
  const inspectionDeadline = new Date(now.getTime() + 48 * 60 * 60 * 1000); // +48 hours

  await prisma.$transaction(async (tx) => {
    assertValidTransition(order.status, OrderStatus.DELIVERY_WINDOW);

    if (input.packagePhotoUrls && input.packagePhotoUrls.length > 0) {
      await tx.orderMilestoneProof.create({
        data: {
          orderId: order.id,
          stage: ProofStage.STAGE_3_DISPATCH,
          submittedBy: ActorType.VENDOR,
          mediaUrls: input.packagePhotoUrls,
          notes: `Courier: ${input.courierName} | Waybill: ${input.waybillNumber}`,
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.DELIVERY_WINDOW,
        courierName: input.courierName.trim(),
        waybillNumber: input.waybillNumber.trim(),
        dispatchedAt: order.dispatchedAt ?? now,
        deliveredAt: now,
        deliveryWindowEndsAt: inspectionDeadline,
      },
    });

    await tx.orderStateLog.create({
      data: {
        orderId: order.id,
        fromStatus: OrderStatus.DISPATCHED,
        toStatus: OrderStatus.DELIVERY_WINDOW,
        actorType: ActorType.VENDOR,
        reason: `Order marked delivered via ${input.courierName} (${input.waybillNumber}). 48-hour inspection started.`,
      },
    });
  });

  if (process.env.QSTASH_TOKEN && process.env.NEXT_PUBLIC_APP_URL) {
    await qstash.publishJSON({
      url: `${process.env.NEXT_PUBLIC_APP_URL}/api/jobs/auto-release`,
      body: { orderId: order.id, stage: "STAGE_3" },
      delay: "48h",
    });
  }

  revalidatePath(`/o/${order.slug}`);
  return { success: true };
}

/**
 * Buyer confirms satisfactory receipt, releasing Stage 3 immediately.
 */
export async function confirmDeliveryByBuyer(orderSlug: string) {
  const order = await prisma.order.findUnique({ where: { slug: orderSlug } });
  if (!order) return { success: false, error: "Order not found." };

  try {
    await releaseStage3FinalSettlement({
      orderId: order.id,
      actorType: ActorType.BUYER,
      reason: "Buyer confirmed satisfactory order delivery.",
    });
    revalidatePath(`/o/${orderSlug}`);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to complete order.",
    };
  }
}

/**
 * Freezes all unreleased tranches immediately and opens a 48-hour evidence window.
 */
export async function openOrderDispute(input: {
  orderSlug: string;
  reason: string;
  evidenceUrls?: string[];
}) {
  const order = await prisma.order.findUnique({
    where: { slug: input.orderSlug },
  });
  if (!order) return { success: false, error: "Order not found." };

  try {
    assertValidTransition(order.status, OrderStatus.DISPUTED);
  } catch {
    return {
      success: false,
      error: `Disputes cannot be opened while order is ${order.status}.`,
    };
  }

  const evidenceDeadline = new Date(Date.now() + 48 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    if (input.evidenceUrls && input.evidenceUrls.length > 0) {
      await tx.orderMilestoneProof.create({
        data: {
          orderId: order.id,
          stage: ProofStage.DISPUTE_EVIDENCE,
          submittedBy: ActorType.BUYER,
          mediaUrls: input.evidenceUrls,
          notes: input.reason.trim(),
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.DISPUTED,
        stage2ReviewEndsAt: null,
        deliveryWindowEndsAt: null,
        disputeWindowEndsAt: evidenceDeadline,
      },
    });

    await tx.vendor.update({
      where: { id: order.vendorId },
      data: {
        disputedOrdersCount: { increment: 1 },
      },
    });

    await tx.orderStateLog.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: OrderStatus.DISPUTED,
        actorType: ActorType.BUYER,
        reason: `Dispute opened: ${input.reason.trim()}. All unreleased tranches frozen.`,
      },
    });
  });

  revalidatePath(`/o/${order.slug}`);
  revalidatePath("/admin");
  return { success: true };
}
