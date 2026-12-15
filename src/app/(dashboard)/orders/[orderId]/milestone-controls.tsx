"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { OrderStatus } from "@prisma/client";
import {
  submitStage2Proof,
  markOrderDeliveredForInspection,
} from "@/app/o/[orderSlug]/lifecycle-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function VendorMilestoneControls({
  orderId,
  orderSlug,
  status,
}: {
  orderId: string;
  orderSlug: string;
  status: OrderStatus;
}) {
  const [isPending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [proofUrls, setProofUrls] = useState<string[]>([]);
  const [proofNotes, setProofNotes] = useState("");

  const [courierName, setCourierName] = useState("");
  const [waybillNumber, setWaybillNumber] = useState("");

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const presignRes = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          contentType: file.type,
          fileExtension: ext,
        }),
      });

      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignData.error || "Could not get upload URL");
      }

      const uploadRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!uploadRes.ok) {
        throw new Error("Direct upload to storage failed");
      }

      setProofUrls((prev) => [...prev, presignData.publicUrl]);
      toast.success("Proof photo uploaded!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function handleStage2Submit(e: React.FormEvent) {
    e.preventDefault();
    if (proofUrls.length === 0) {
      toast.error("Upload at least one proof-of-work photo first.");
      return;
    }

    startTransition(async () => {
      const res = await submitStage2Proof({
        orderSlug,
        mediaUrls: proofUrls,
        notes: proofNotes,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        "Stage 2 proof submitted! 24-hour buyer review timer started."
      );
    });
  }

  function handleDispatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await markOrderDeliveredForInspection({
        orderSlug,
        courierName,
        waybillNumber,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Dispatch logged! 48-hour buyer inspection timer started.");
    });
  }

  if (
    status === OrderStatus.FUNDED_STAGE_1 ||
    status === OrderStatus.IN_PRODUCTION
  ) {
    return (
      <Card className="border-[#EA580C]/40 bg-[#111114]">
        <CardHeader>
          <CardTitle className="text-lg">
            Submit Stage 2 Proof-of-Work
          </CardTitle>
          <CardDescription>
            Upload timestamped photo/video progress to trigger your Stage 2
            payout (auto-releases in 24 hours if buyer does not dispute).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleStage2Submit} className="space-y-4">
            <div className="space-y-2">
              <Label>Upload Production Photo / Video</Label>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4"
                disabled={uploading}
                onChange={handleFileUpload}
              />
              {proofUrls.length > 0 && (
                <p className="font-mono text-xs text-emerald-400">
                  {proofUrls.length} file(s) attached
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Production Update Note</Label>
              <Textarea
                placeholder="Fabric cut, embroidery completed, ready for final stitching..."
                value={proofNotes}
                onChange={(e) => setProofNotes(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              disabled={isPending || uploading}
              className="w-full bg-[#EA580C] font-semibold text-white hover:bg-[#F97316]"
            >
              {isPending
                ? "Submitting Proof..."
                : "Submit Proof & Start 24h Review"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  if (status === OrderStatus.DISPATCHED) {
    return (
      <Card className="border-[#EA580C]/40 bg-[#111114]">
        <CardHeader>
          <CardTitle className="text-lg">
            Log Delivery & Start Final Settlement Timer
          </CardTitle>
          <CardDescription>
            Enter courier/waybill details to start the 48-hour buyer inspection
            countdown for your final Stage 3 payout.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDispatchSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Courier / Dispatch Partner</Label>
                <Input
                  required
                  placeholder="GIG Logistics / Topship / Dispatch Rider"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Waybill / Tracking Number</Label>
                <Input
                  required
                  placeholder="GIG-99482710"
                  value={waybillNumber}
                  onChange={(e) => setWaybillNumber(e.target.value)}
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isPending}
              className="w-full bg-[#EA580C] font-semibold text-white hover:bg-[#F97316]"
            >
              {isPending
                ? "Logging Dispatch..."
                : "Confirm Delivery & Start 48h Timer"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-[#27272A] bg-[#111114]">
      <CardContent className="text-muted-foreground py-5 text-sm">
        Current Order Status:{" "}
        <span className="font-semibold text-white">{status}</span>. No pending
        vendor action required right now.
      </CardContent>
    </Card>
  );
}
