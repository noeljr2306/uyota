"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  approveStage2ProofByBuyer,
  confirmDeliveryByBuyer,
  openOrderDispute,
} from "./lifecycle-actions";
import { OrderStatus } from "@prisma/client";
import { initiateBuyerCheckout } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface CheckoutClientProps {
  order: {
    slug: string;
    title: string;
    description: string | null;
    status: OrderStatus;
    buyerName: string;
    buyerEmail: string | null;
    specs: {
      size: string;
      color: string;
      material?: string;
      customNotes?: string;
    };
    deliveryDeadline: string;
    itemAmountKobo: number;
    totalChargeKobo: number;
    stage1Pct: number;
    stage2Pct: number;
    stage3Pct: number;
    waybillNumber: string | null;
    courierName: string | null;
  };
  vendor: {
    businessName: string;
    handle: string;
    completedOrdersCount: number;
    onTimeDeliveriesCount: number;
    disputedOrdersCount: number;
  };
  isVerifyingRedirect: boolean;
}

function formatNaira(kobo: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(kobo / 100);
}

export function OrderCheckoutClient({
  order,
  vendor,
  isVerifyingRedirect,
}: CheckoutClientProps) {
  const [email, setEmail] = useState(order.buyerEmail ?? "");
  const [specsAccepted, setSpecsAccepted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const buyerFeeKobo = order.totalChargeKobo - order.itemAmountKobo;
  const onTimeRate =
    vendor.completedOrdersCount > 0
      ? Math.round(
          (vendor.onTimeDeliveriesCount / vendor.completedOrdersCount) * 100
        )
      : null;

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!specsAccepted) {
      toast.error(
        "Please confirm the locked item specifications before paying."
      );
      return;
    }

    startTransition(async () => {
      const res = await initiateBuyerCheckout({
        orderSlug: order.slug,
        buyerEmail: email,
        specsAccepted: true,
      });

      if (!res.success || !res.authorizationUrl) {
        toast.error(res.error ?? "Unable to initialize payment.");
        return;
      }

      window.location.href = res.authorizationUrl;
    });
  }

  return (
    <div className="space-y-6">
      {/* Header & Vendor Trust Banner */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            Uyota Protected Escrow Order
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {order.title}
          </h1>
          <p className="text-muted-foreground text-sm">
            Sold by{" "}
            <span className="text-foreground font-medium">
              {vendor.businessName}
            </span>{" "}
            • For{" "}
            <span className="text-foreground font-medium">
              {order.buyerName}
            </span>
          </p>
        </div>
        <Badge
          variant={
            order.status === OrderStatus.PENDING_PAYMENT
              ? "secondary"
              : "default"
          }
          className="w-fit"
        >
          {order.status.replaceAll("_", " ")}
        </Badge>
      </div>

      {/* Vendor Fulfillment Summary */}
      <Card className="bg-muted/30">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
          <div>
            <span className="text-muted-foreground">Vendor Track Record: </span>
            <span className="font-medium">
              {vendor.completedOrdersCount} fulfilled orders
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">On-Time Rate: </span>
            <span className="font-medium">
              {onTimeRate !== null
                ? `${onTimeRate}%`
                : "New Vendor (40% Deposit Cap Active)"}
            </span>
          </div>
        </CardContent>
      </Card>

      {isVerifyingRedirect && order.status === OrderStatus.PENDING_PAYMENT && (
        <Card className="border-amber-500/40 bg-amber-500/10">
          <CardContent className="py-4 text-sm">
            Payment received by gateway—confirming webhook settlement. Refresh
            in a few seconds if status has not updated yet.
          </CardContent>
        </Card>
      )}

      {/* Locked Specifications Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Locked Order Specifications
          </CardTitle>
          <CardDescription>
            These terms serve as the binding baseline if a dispute is ever
            raised.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <p className="text-muted-foreground text-xs">Size / Dimensions</p>
              <p className="font-medium">{order.specs.size}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Color</p>
              <p className="font-medium">{order.specs.color}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Delivery Deadline</p>
              <p className="font-medium">
                {new Date(order.deliveryDeadline).toLocaleDateString("en-NG", {
                  dateStyle: "medium",
                })}
              </p>
            </div>
          </div>

          {order.specs.material && (
            <div>
              <p className="text-muted-foreground text-xs">Material / Fabric</p>
              <p className="font-medium">{order.specs.material}</p>
            </div>
          )}

          {order.specs.customNotes && (
            <div>
              <p className="text-muted-foreground text-xs">Custom Notes</p>
              <p className="bg-muted text-foreground rounded-md p-2.5">
                {order.specs.customNotes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Milestone Release Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            How Your Payment Is Protected
          </CardTitle>
          <CardDescription>
            Your funds are held by a licensed payment processor and released
            only as milestones are verified.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span>Stage 1 • Material Deposit (Released at payment)</span>
            <span className="font-mono font-medium">{order.stage1Pct}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Stage 2 • Proof-of-Work Photo/Video (24h review)</span>
            <span className="font-mono font-medium">{order.stage2Pct}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Stage 3 • Final Delivery Confirmation (48h inspection)</span>
            <span className="font-mono font-medium">{order.stage3Pct}%</span>
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Item Price</span>
            <span>{formatNaira(order.itemAmountKobo)}</span>
          </div>
          {buyerFeeKobo > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Buyer Protection & Gateway Fee
              </span>
              <span>{formatNaira(buyerFeeKobo)}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-base font-semibold">
            <span>Total Due</span>
            <span>{formatNaira(order.totalChargeKobo)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Checkout Form (Only shown when PENDING_PAYMENT) */}
      {order.status === OrderStatus.PENDING_PAYMENT ? (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handlePay} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="buyerEmail">
                  Email Address (for escrow receipts & tracking)
                </Label>
                <Input
                  id="buyerEmail"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={specsAccepted}
                  onChange={(e) => setSpecsAccepted(e.target.checked)}
                  className="border-input mt-1 h-4 w-4 rounded"
                />
                <span className="text-muted-foreground">
                  I have reviewed and confirmed the locked specifications,
                  custom notes, and delivery deadline above.
                </span>
              </label>

              <Button
                type="submit"
                disabled={isPending}
                className="w-full"
                size="lg"
              >
                {isPending
                  ? "Redirecting to Secure Payment..."
                  : `Pay ${formatNaira(order.totalChargeKobo)} via Bank Transfer or Card`}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-[#EA580C]/40 bg-[#111114]">
          <CardContent className="space-y-4 py-5 text-sm">
            <div className="space-y-1">
              <p className="font-semibold text-[#F97316]">
                Escrow Funded & Protected
              </p>
              <p className="text-muted-foreground">
                Current Stage:{" "}
                <span className="font-medium text-white">
                  {order.status.replaceAll("_", " ")}
                </span>
                {order.waybillNumber &&
                  ` • Waybill: ${order.waybillNumber} (${order.courierName})`}
              </p>
            </div>

            {order.status === OrderStatus.STAGE_2_REVIEW && (
              <div className="flex flex-wrap gap-3 pt-1">
                <Button
                  type="button"
                  disabled={isPending}
                  className="bg-[#EA580C] font-semibold text-white hover:bg-[#F97316]"
                  onClick={() =>
                    startTransition(async () => {
                      const res = await approveStage2ProofByBuyer(order.slug);
                      if (!res.success) toast.error(res.error);
                      else
                        toast.success(
                          "Stage 2 approved! Milestone released to vendor."
                        );
                    })
                  }
                >
                  Approve Proof-of-Work ({order.stage2Pct}%)
                </Button>
              </div>
            )}

            {order.status === OrderStatus.DELIVERY_WINDOW && (
              <div className="flex flex-wrap gap-3 pt-1">
                <Button
                  type="button"
                  disabled={isPending}
                  className="bg-emerald-600 font-semibold text-white hover:bg-emerald-500"
                  onClick={() =>
                    startTransition(async () => {
                      const res = await confirmDeliveryByBuyer(order.slug);
                      if (!res.success) toast.error(res.error);
                      else
                        toast.success(
                          "Delivery confirmed! Final settlement released."
                        );
                    })
                  }
                >
                  Confirm Satisfactory Delivery ({order.stage3Pct}%)
                </Button>
              </div>
            )}

            {(order.status === OrderStatus.FUNDED_STAGE_1 ||
              order.status === OrderStatus.IN_PRODUCTION ||
              order.status === OrderStatus.STAGE_2_REVIEW ||
              order.status === OrderStatus.DISPATCHED ||
              order.status === OrderStatus.DELIVERY_WINDOW) && (
              <div className="border-t border-[#27272A] pt-3">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={() => {
                    const reason = window.prompt(
                      "Describe the issue (e.g., missed deadline, wrong size/color, damaged item):"
                    );
                    if (!reason || reason.trim().length < 5) return;
                    startTransition(async () => {
                      const res = await openOrderDispute({
                        orderSlug: order.slug,
                        reason,
                      });
                      if (!res.success) toast.error(res.error);
                      else
                        toast.error(
                          "Dispute opened. Unreleased funds are now frozen."
                        );
                    });
                  }}
                >
                  Report Issue & Freeze Remaining Funds
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
