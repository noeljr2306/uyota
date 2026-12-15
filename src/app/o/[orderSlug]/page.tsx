import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { OrderSpecs } from "@/lib/escrow/types";
import { OrderCheckoutClient } from "./checkout-client";

interface PageProps {
  params: Promise<{ orderSlug: string }>;
  searchParams: Promise<{ payment?: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { orderSlug } = await params;
  const order = await prisma.order.findUnique({
    where: { slug: orderSlug },
    include: { vendor: true },
  });

  if (!order) {
    return { title: "Order Not Found — Uyota" };
  }

  const price = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(order.totalChargeKobo / 100);

  return {
    title: `${order.title} (${price}) — Protected by Uyota`,
    description: `Milestone-protected pre-order from ${order.vendor.businessName}. Pay safely via bank transfer or card.`,
  };
}

export default async function PublicOrderPage({
  params,
  searchParams,
}: PageProps) {
  const [{ orderSlug }, query] = await Promise.all([params, searchParams]);

  const order = await prisma.order.findUnique({
    where: { slug: orderSlug },
    include: { vendor: true },
  });

  if (!order) {
    notFound();
  }

  const specs = order.specsJson as OrderSpecs;

  return (
    <main className="container mx-auto max-w-2xl px-4 py-8">
      <OrderCheckoutClient
        order={{
          slug: order.slug,
          title: order.title,
          description: order.description,
          status: order.status,
          buyerName: order.buyerName,
          buyerEmail: order.buyerEmail,
          specs,
          deliveryDeadline: order.deliveryDeadline.toISOString(),
          itemAmountKobo: order.itemAmountKobo,
          totalChargeKobo: order.totalChargeKobo,
          stage1Pct: order.stage1Pct,
          stage2Pct: order.stage2Pct,
          stage3Pct: order.stage3Pct,
          waybillNumber: order.waybillNumber,
          courierName: order.courierName,
        }}
        vendor={{
          businessName: order.vendor.businessName,
          handle: order.vendor.handle,
          completedOrdersCount: order.vendor.completedOrdersCount,
          onTimeDeliveriesCount: order.vendor.onTimeDeliveriesCount,
          disputedOrdersCount: order.vendor.disputedOrdersCount,
        }}
        isVerifyingRedirect={query.payment === "verifying"}
      />
    </main>
  );
}
