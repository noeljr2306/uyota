import { revalidatePath } from "next/cache";
import {
  ActorType,
  OrderStatus,
  TrancheType,
  TransactionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { OrderSpecs } from "@/lib/escrow/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

async function resolveDisputeAction(formData: FormData) {
  "use server";

  const orderId = String(formData.get("orderId") || "");
  const decision = String(formData.get("decision") || "");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { transactions: true },
  });

  if (!order || order.status !== OrderStatus.DISPUTED) return;

  // Calculate how much of vendorNetTotalKobo was already disbursed
  const alreadyDisbursedKobo = order.transactions
    .filter(
      (t) =>
        t.tranche !== TrancheType.BUYER_COLLECTION &&
        t.status === TransactionStatus.SUCCESS
    )
    .reduce((sum, t) => sum + t.amountKobo, 0);

  const frozenBalanceKobo = Math.max(
    0,
    order.vendorNetTotalKobo - alreadyDisbursedKobo
  );

  await prisma.$transaction(async (tx) => {
    if (decision === "REFUND_BUYER" && frozenBalanceKobo > 0) {
      await tx.ledgerTransaction.create({
        data: {
          orderId: order.id,
          tranche: TrancheType.BUYER_REFUND,
          amountKobo: frozenBalanceKobo,
          status: TransactionStatus.PENDING,
          idempotencyKey: `ord_${order.id}_DISPUTE_REFUND`,
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.RESOLVED,
        disputeWindowEndsAt: null,
      },
    });

    await tx.orderStateLog.create({
      data: {
        orderId: order.id,
        fromStatus: OrderStatus.DISPUTED,
        toStatus: OrderStatus.RESOLVED,
        actorType: ActorType.ADMIN,
        reason:
          decision === "REFUND_BUYER"
            ? `Admin ruled for buyer. Unreleased balance (${frozenBalanceKobo} kobo) queued for refund.`
            : "Admin ruled for vendor. Order closed as resolved.",
      },
    });
  });

  revalidatePath("/admin");
}

export default async function AdminDisputesPage() {
  const disputedOrders = await prisma.order.findMany({
    where: { status: OrderStatus.DISPUTED },
    include: {
      vendor: true,
      proofs: { orderBy: { createdAt: "asc" } },
      stateLogs: { orderBy: { createdAt: "desc" }, take: 5 },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <main className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Dispute Arbitration Console
        </h1>
        <p className="text-muted-foreground text-sm">
          Evaluate submitted evidence strictly against each order&apos;s locked
          Stage 1 specifications.
        </p>
      </div>

      {disputedOrders.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            No active disputes. All escrow orders are running smoothly.
          </CardContent>
        </Card>
      ) : (
        disputedOrders.map((order) => {
          const specs = order.specsJson as OrderSpecs;
          return (
            <Card key={order.id} className="border-destructive/40">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">
                    {order.title} ({order.slug})
                  </CardTitle>
                  <Badge variant="destructive">FROZEN • DISPUTED</Badge>
                </div>
                <CardDescription>
                  Vendor: {order.vendor.businessName} • Buyer: {order.buyerName}{" "}
                  ({order.buyerPhone})
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="bg-muted space-y-1 rounded-md p-3">
                  <p className="font-medium">Locked Specifications Baseline:</p>
                  <p>
                    Size: {specs.size} | Color: {specs.color}
                    {specs.material ? ` | Material: ${specs.material}` : ""}
                  </p>
                  {specs.customNotes && <p>Notes: {specs.customNotes}</p>}
                </div>

                <div className="space-y-2">
                  <p className="font-medium">
                    Submitted Evidence & Timeline ({order.proofs.length}):
                  </p>
                  {order.proofs.map((p) => (
                    <div
                      key={p.id}
                      className="space-y-1 rounded border p-2.5 text-xs"
                    >
                      <p className="font-semibold">
                        {p.stage} • Submitted by {p.submittedBy}
                      </p>
                      {p.notes && <p>{p.notes}</p>}
                      <p className="text-muted-foreground break-all">
                        Media: {p.mediaUrls.join(", ")}
                      </p>
                    </div>
                  ))}
                </div>

                <form
                  action={resolveDisputeAction}
                  className="flex flex-wrap gap-3 pt-2"
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  <Button
                    type="submit"
                    name="decision"
                    value="REFUND_BUYER"
                    variant="destructive"
                  >
                    Rule for Buyer (Refund Unreleased Funds)
                  </Button>
                  <Button
                    type="submit"
                    name="decision"
                    value="RELEASE_VENDOR"
                    variant="outline"
                  >
                    Rule for Vendor (Close & Release)
                  </Button>
                </form>
              </CardContent>
            </Card>
          );
        })
      )}
    </main>
  );
}
