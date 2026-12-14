import { listNigerianBanks } from "@/lib/paystack/client";
import { getActiveVendor } from "../actions";
import { PayoutAccountForm } from "./payout-form";

export default async function SettingsPage() {
  const [vendor, banks] = await Promise.all([
    getActiveVendor(),
    listNigerianBanks(),
  ]);

  return (
    <main className="container mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">
          Payout Settings
        </h1>
        <p className="text-muted-foreground text-sm">
          Manage where Uyota sends your automated milestone tranches for{" "}
          {vendor.businessName}.
        </p>
      </div>

      <PayoutAccountForm
        banks={banks.map((b) => ({ code: b.code, name: b.name }))}
        currentAccount={{
          bankName: vendor.bankName,
          accountNumber: vendor.accountNumber,
          accountName: vendor.accountName,
          isVerified: Boolean(vendor.paystackRecipientCode),
        }}
      />
    </main>
  );
}
