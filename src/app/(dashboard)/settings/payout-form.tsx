"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveVendorPayoutAccount } from "../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Badge } from "@/components/ui/badge";

interface BankOption {
  code: string;
  name: string;
}

export function PayoutAccountForm({
  banks,
  currentAccount,
}: {
  banks: BankOption[];
  currentAccount: {
    bankName: string | null;
    accountNumber: string | null;
    accountName: string | null;
    isVerified: boolean;
  };
}) {
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bankCode || accountNumber.length !== 10) {
      toast.error("Select a bank and enter a valid 10-digit account number.");
      return;
    }

    startTransition(async () => {
      const res = await saveVendorPayoutAccount({ bankCode, accountNumber });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Verified & saved: ${res.accountName} (${res.bankName})`);
      setAccountNumber("");
    });
  }

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Settlement Bank Account</CardTitle>
          {currentAccount.isVerified ? (
            <Badge variant="default">Verified Recipient</Badge>
          ) : (
            <Badge variant="secondary">Not Connected</Badge>
          )}
        </div>
        <CardDescription>
          Milestone payouts (Material Deposit, Proof-of-Work, and Final
          Settlement) are disbursed directly to this account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {currentAccount.isVerified && (
          <div className="bg-muted/40 rounded-lg border p-4 text-sm">
            <p className="font-medium">{currentAccount.accountName}</p>
            <p className="text-muted-foreground">
              {currentAccount.bankName} • {currentAccount.accountNumber}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bank">Select Bank</Label>
            <Select
              value={bankCode}
              onValueChange={(value) => setBankCode(value ?? "")}
            >
              <SelectTrigger id="bank">
                <SelectValue placeholder="Choose your bank..." />
              </SelectTrigger>
              <SelectContent>
                {banks.map((bank) => (
                  <SelectItem key={bank.code} value={bank.code}>
                    {bank.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="accountNumber">
              10-Digit Account Number (NUBAN)
            </Label>
            <Input
              id="accountNumber"
              inputMode="numeric"
              maxLength={10}
              placeholder="0123456789"
              value={accountNumber}
              onChange={(e) =>
                setAccountNumber(e.target.value.replace(/\D/g, ""))
              }
            />
          </div>

          <Button type="submit" disabled={isPending} className="w-full">
            {isPending
              ? "Verifying Account..."
              : "Verify & Save Settlement Account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
