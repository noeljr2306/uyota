"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { signInOrRegisterVendor } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function VendorLoginPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await signInOrRegisterVendor({
        email,
        businessName: needsOnboarding ? businessName : undefined,
        phone: needsOnboarding ? phone : undefined,
      });

      if (!res.success) {
        if (res.needsOnboarding) {
          setNeedsOnboarding(true);
          toast.info(res.error);
          return;
        }
        toast.error(res.error);
        return;
      }

      toast.success("Welcome back to Uyota");
      router.push("/orders");
      router.refresh();
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090B] px-4">
      <Card className="w-full max-w-md border-[#27272A] bg-[#111114]">
        <CardHeader className="space-y-2">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#EA580C]/30 bg-[#EA580C]/10 px-3 py-1 text-xs font-medium text-[#F97316]">
            UYOTA • VENDOR PORTAL
          </div>
          <CardTitle className="text-2xl tracking-tight">
            {needsOnboarding
              ? "Launch Your Brand Storefront"
              : "Sign in to Uyota"}
          </CardTitle>
          <CardDescription>
            {needsOnboarding
              ? "Set up your brand identity to start generating milestone-protected order links."
              : "Manage pre-orders, upload production proofs, and track staged payouts."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Brand Email</Label>
              <Input
                id="email"
                type="email"
                required
                placeholder="hello@krovestudio.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {needsOnboarding && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="businessName">Brand / Business Name</Label>
                  <Input
                    id="businessName"
                    required
                    placeholder="KROVÉ Studio"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">WhatsApp Number</Label>
                  <Input
                    id="phone"
                    required
                    placeholder="+2348012345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </>
            )}

            <Button
              type="submit"
              disabled={isPending}
              className="w-full bg-[#EA580C] font-semibold text-white hover:bg-[#F97316]"
            >
              {isPending
                ? "Authenticating..."
                : needsOnboarding
                  ? "Create Vendor Account"
                  : "Continue to Dashboard"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
