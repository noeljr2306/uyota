import { OrderStatus } from "@prisma/client";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: [OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED],
  PENDING_PAYMENT: [OrderStatus.FUNDED_STAGE_1, OrderStatus.CANCELLED],
  FUNDED_STAGE_1: [OrderStatus.IN_PRODUCTION, OrderStatus.DISPUTED],
  IN_PRODUCTION: [OrderStatus.STAGE_2_REVIEW, OrderStatus.DISPUTED],
  STAGE_2_REVIEW: [OrderStatus.DISPATCHED, OrderStatus.DISPUTED],
  DISPATCHED: [OrderStatus.DELIVERY_WINDOW, OrderStatus.DISPUTED],
  DELIVERY_WINDOW: [OrderStatus.COMPLETED, OrderStatus.DISPUTED],
  DISPUTED: [OrderStatus.RESOLVED],
  COMPLETED: [],
  RESOLVED: [],
  CANCELLED: [],
};

export function assertValidTransition(
  from: OrderStatus,
  to: OrderStatus
): void {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid order state transition: ${from} -> ${to}`);
  }
}
