"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FeeBearer } from "@prisma/client";
import { createEscrowOrder } from "../../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NewOrderPage() {
  const [isPending, startTransition] = useTransition();
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  const [form, setForm] = useState({
    buyerName: "",
    buyerPhone: "",
    buyerEmail: "",
    title: "",
    size: "",
    color: "",
    material: "",
    customNotes: "",
    deliveryDeadline: "",
    itemAmountNaira: "25000",
    feeBearer: FeeBearer.SPLIT as FeeBearer,
    stage1Pct: 40,
    stage2Pct: 30,
    stage3Pct: 30,
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createEscrowOrder({
        buyerName: form.buyerName,
        buyerPhone: form.buyerPhone,
        buyerEmail: form.buyerEmail,
        title: form.title,
        specs: {
          size: form.size,
          color: form.color,
          material: form.material || undefined,
          customNotes: form.customNotes || undefined,
        },
        deliveryDeadline: form.deliveryDeadline,
        itemAmountNaira: Number(form.itemAmountNaira),
        feeBearer: form.feeBearer,
        stage1Pct: Number(form.stage1Pct),
        stage2Pct: Number(form.stage2Pct),
        stage3Pct: Number(form.stage3Pct),
      });

      if (!res.success) {
        toast.error(res.error);
        return;
      }

      setGeneratedLink(res.checkoutUrl!);
      toast.success("Spec-locked escrow link created!");
    });
  }

  return (
    <main className="container mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create Protected Order Link
        </h1>
        <p className="text-muted-foreground text-sm">
          Lock specifications and milestone tranches before sharing with your
          buyer.
        </p>
      </div>

      {generatedLink && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base">
              Order Link Ready to Share
            </CardTitle>
            <CardDescription>
              Send this link to your buyer on WhatsApp or Instagram DM.
              Specifications are locked.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Input readOnly value={generatedLink} />
            <Button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(generatedLink);
                toast.success("Checkout link copied!");
              }}
            >
              Copy Link
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleCreate} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Buyer Name</Label>
                <Input
                  required
                  placeholder="Chiamaka Okafor"
                  value={form.buyerName}
                  onChange={(e) =>
                    setForm({ ...form, buyerName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Buyer WhatsApp Phone</Label>
                <Input
                  required
                  placeholder="+2348012345678"
                  value={form.buyerPhone}
                  onChange={(e) =>
                    setForm({ ...form, buyerPhone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Item Title</Label>
              <Input
                required
                placeholder="Custom Heavyweight Boxy Hoodie — Pre-Order"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Size / Dimensions</Label>
                <Input
                  required
                  placeholder="Large (Chest 46in)"
                  value={form.size}
                  onChange={(e) => setForm({ ...form, size: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Color</Label>
                <Input
                  required
                  placeholder="Washed Charcoal"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Material / Fabric</Label>
                <Input
                  placeholder="450gsm French Terry"
                  value={form.material}
                  onChange={(e) =>
                    setForm({ ...form, material: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Custom Notes (Dispute Baseline)</Label>
              <Textarea
                placeholder="Puff print on back, embroidered logo on left chest..."
                value={form.customNotes}
                onChange={(e) =>
                  setForm({ ...form, customNotes: e.target.value })
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Item Price (₦)</Label>
                <Input
                  type="number"
                  min={10000}
                  required
                  value={form.itemAmountNaira}
                  onChange={(e) =>
                    setForm({ ...form, itemAmountNaira: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Delivery Deadline</Label>
                <Input
                  type="date"
                  required
                  value={form.deliveryDeadline}
                  onChange={(e) =>
                    setForm({ ...form, deliveryDeadline: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Escrow Fee Bearer</Label>
                <Select
                  value={form.feeBearer}
                  onValueChange={(val) =>
                    setForm({ ...form, feeBearer: val as FeeBearer })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={FeeBearer.SPLIT}>50/50 Split</SelectItem>
                    <SelectItem value={FeeBearer.BUYER}>Buyer Pays</SelectItem>
                    <SelectItem value={FeeBearer.VENDOR}>
                      Vendor Absorbs
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 rounded-lg border p-4">
              <div className="space-y-1">
                <Label className="text-xs">Stage 1: Deposit %</Label>
                <Input
                  type="number"
                  min={10}
                  max={60}
                  value={form.stage1Pct}
                  onChange={(e) =>
                    setForm({ ...form, stage1Pct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Stage 2: Proof %</Label>
                <Input
                  type="number"
                  min={0}
                  max={70}
                  value={form.stage2Pct}
                  onChange={(e) =>
                    setForm({ ...form, stage2Pct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Stage 3: Delivery %</Label>
                <Input
                  type="number"
                  min={10}
                  max={80}
                  value={form.stage3Pct}
                  onChange={(e) =>
                    setForm({ ...form, stage3Pct: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <Button type="submit" disabled={isPending} className="w-full">
              {isPending
                ? "Locking Specs & Generating Link..."
                : "Generate Protected Order Link"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
