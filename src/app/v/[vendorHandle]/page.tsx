import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KycTier, OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface PageProps {
  params: Promise<{ vendorHandle: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { vendorHandle } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { handle: vendorHandle.toLowerCase() },
  });

  if (!vendor) {
    return { title: "Vendor Not Found — Uyota" };
  }

  return {
    title: `${vendor.businessName} (@${vendor.handle}) — Verified Uyota Fulfillment Profile`,
    description: `${vendor.completedOrdersCount} milestone-protected orders fulfilled on Uyota.`,
  };
}

export default async function PublicVendorProfilePage({ params }: PageProps) {
  const { vendorHandle } = await params;

  const vendor = await prisma.vendor.findUnique({
    where: { handle: vendorHandle.toLowerCase() },
    include: {
      orders: {
        where: { status: OrderStatus.COMPLETED },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!vendor) {
    notFound();
  }

  const totalClosed = vendor.completedOrdersCount + vendor.disputedOrdersCount;
  const onTimeRate =
    vendor.completedOrdersCount > 0
      ? Math.round(
          (vendor.onTimeDeliveriesCount / vendor.completedOrdersCount) * 100
        )
      : null;

  const disputeFreeRate =
    totalClosed > 0
      ? Math.round((vendor.completedOrdersCount / totalClosed) * 100)
      : null;

  return (
    <main className="container mx-auto max-w-xl space-y-6 px-4 py-12">
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
                Uyota Verified Trust Profile
              </p>
              <CardTitle className="mt-1 text-2xl">
                {vendor.businessName}
              </CardTitle>
              <CardDescription>@{vendor.handle}</CardDescription>
            </div>

            <Badge
              variant={
                vendor.kycTier === KycTier.VERIFIED ? "default" : "secondary"
              }
            >
              {vendor.kycTier === KycTier.VERIFIED
                ? "KYC Verified Merchant"
                : "Active Merchant"}
            </Badge>
          </div>

          {vendor.bio && (
            <p className="text-muted-foreground text-sm">{vendor.bio}</p>
          )}

          <div className="text-muted-foreground flex flex-wrap gap-3 pt-1 text-xs">
            {vendor.instagramHandle && (
              <span>Instagram: {vendor.instagramHandle}</span>
            )}
            {vendor.tiktokHandle && <span>TikTok: {vendor.tiktokHandle}</span>}
            {vendor.bankName && <span>Settlement Bank: {vendor.bankName}</span>}
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-6 pt-6">
          {/* Core Fulfillment Metrics Grid */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border p-3">
              <p className="font-mono text-2xl font-semibold">
                {vendor.completedOrdersCount}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                Fulfilled Orders
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="font-mono text-2xl font-semibold">
                {onTimeRate !== null ? `${onTimeRate}%` : "—"}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                On-Time Delivery
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="font-mono text-2xl font-semibold">
                {disputeFreeRate !== null ? `${disputeFreeRate}%` : "—"}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                Dispute-Free Rate
              </p>
            </div>
          </div>

          {/* Recent Completed Orders Feed */}
          <div className="space-y-2.5">
            <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              Recent Protected Deliveries
            </h2>

            {vendor.orders.length === 0 ? (
              <p className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-xs">
                No completed escrow orders yet. New orders with this vendor are
                protected by Uyota milestone releases.
              </p>
            ) : (
              <div className="space-y-2">
                {vendor.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{ord.title}</span>
                    <span className="text-muted-foreground ml-2 shrink-0 text-xs">
                      Delivered{" "}
                      {ord.updatedAt.toLocaleDateString("en-NG", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
