import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveVendor } from "../../actions";
import { VendorMilestoneControls } from "./milestone-controls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function VendorOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const [{ orderId }, vendor] = await Promise.all([params, getActiveVendor()]);

  const order = await prisma.order.findFirst({
    where: { id: orderId, vendorId: vendor.id },
    include: {
      stateLogs: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) notFound();

  return (
    <main className="container mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <p className="font-mono text-xs text-[#F97316]">ORDER #{order.slug}</p>
        <h1 className="text-2xl font-bold tracking-tight">{order.title}</h1>
        <p className="text-muted-foreground text-sm">
          Buyer: {order.buyerName} • {order.buyerPhone}
        </p>
      </div>

      <VendorMilestoneControls
        orderId={order.id}
        orderSlug={order.slug}
        status={order.status}
      />

      <Card className="border-[#27272A] bg-[#111114]">
        <CardHeader>
          <CardTitle className="text-base">Audit & State Timeline</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {order.stateLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between gap-4 border-b border-[#27272A] pb-2.5 last:border-0"
            >
              <div>
                <p className="font-semibold text-white">
                  {log.toStatus}{" "}
                  <span className="text-muted-foreground">
                    ({log.actorType})
                  </span>
                </p>
                {log.reason && (
                  <p className="text-muted-foreground mt-0.5">{log.reason}</p>
                )}
              </div>
              <span className="text-muted-foreground shrink-0 font-mono">
                {log.createdAt.toLocaleString("en-NG", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
