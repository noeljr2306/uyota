import Link from "next/link";
import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveVendor } from "../actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatNaira(kobo: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(kobo / 100);
}

function getStatusBadge(status: OrderStatus) {
  switch (status) {
    case OrderStatus.COMPLETED:
      return (
        <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
          COMPLETED
        </Badge>
      );
    case OrderStatus.DISPUTED:
      return <Badge variant="destructive">DISPUTED • FROZEN</Badge>;
    case OrderStatus.PENDING_PAYMENT:
      return <Badge variant="secondary">AWAITING PAYMENT</Badge>;
    default:
      return (
        <Badge className="border-[#EA580C]/30 bg-[#EA580C]/15 text-[#F97316]">
          {status.replaceAll("_", " ")}
        </Badge>
      );
  }
}

export default async function VendorOrdersPage() {
  const vendor = await getActiveVendor();

  const orders = await prisma.order.findMany({
    where: { vendorId: vendor.id },
    orderBy: { createdAt: "desc" },
  });

  const activeGmvKobo = orders
    .filter(
      (o) =>
        o.status !== OrderStatus.PENDING_PAYMENT &&
        o.status !== OrderStatus.CANCELLED
    )
    .reduce((sum, o) => sum + o.itemAmountKobo, 0);

  return (
    <main className="container mx-auto max-w-5xl space-y-8 px-4 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Protected Orders
          </h1>
          <p className="text-muted-foreground text-sm">
            Track milestone releases, upload production proofs, and manage
            dispatches.
          </p>
        </div>

        <Link
          href="/orders/new"
          className={cn(
            buttonVariants(),
            "bg-[#EA580C] font-semibold text-white hover:bg-[#F97316]"
          )}
        >
          + Create Protected Order Link
        </Link>
      </div>

      {/* KPI Summary Bar */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-[#27272A] bg-[#111114]">
          <CardHeader className="pb-2">
            <CardDescription>Protected Volume</CardDescription>
            <CardTitle className="font-mono text-2xl text-[#F97316]">
              {formatNaira(activeGmvKobo)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-[#27272A] bg-[#111114]">
          <CardHeader className="pb-2">
            <CardDescription>Fulfilled Orders</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {vendor.completedOrdersCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-[#27272A] bg-[#111114]">
          <CardHeader className="pb-2">
            <CardDescription>Settlement Bank</CardDescription>
            <CardTitle className="truncate text-base">
              {vendor.paystackRecipientCode
                ? `${vendor.bankName} (${vendor.accountNumber})`
                : "Not Connected"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Orders List */}
      {orders.length === 0 ? (
        <Card className="border-dashed border-[#27272A] bg-[#111114]">
          <CardContent className="space-y-3 py-12 text-center">
            <p className="text-muted-foreground text-sm">
              No protected orders yet. Generate your first spec-locked checkout
              link to share on WhatsApp or Instagram.
            </p>
            <Link
              href="/orders/new"
              className={cn(
                buttonVariants(),
                "bg-[#EA580C] text-white hover:bg-[#F97316]"
              )}
            >
              Create Your First Order Link
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Card
              key={order.id}
              className="border-[#27272A] bg-[#111114] transition-colors hover:border-[#EA580C]/50"
            >
              <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-semibold">{order.title}</span>
                    {getStatusBadge(order.status)}
                    <span className="text-muted-foreground font-mono text-xs">
                      #{order.slug}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    Buyer:{" "}
                    <span className="text-foreground">{order.buyerName}</span> (
                    {order.buyerPhone}) • Splits: {order.stage1Pct}/
                    {order.stage2Pct}/{order.stage3Pct}%
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-semibold">
                    {formatNaira(order.vendorNetTotalKobo)}
                  </span>

                  <Link
                    href={`/o/${order.slug}`}
                    target="_blank"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "border-[#27272A]"
                    )}
                  >
                    Buyer Link ↗
                  </Link>

                  <Link
                    href={`/orders/${order.id}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "bg-[#EA580C] text-white hover:bg-[#F97316]"
                    )}
                  >
                    Manage Milestones
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
