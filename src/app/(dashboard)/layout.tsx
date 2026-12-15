import Link from "next/link";
import { getActiveVendor } from "./actions";
import { signOutVendor } from "../(auth)/login/actions";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const vendor = await getActiveVendor();

  return (
    <div className="min-h-screen bg-[#09090B]">
      <header className="sticky top-0 z-30 border-b border-[#27272A] bg-[#09090B]/90 backdrop-blur-md">
        <div className="container mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link
              href="/orders"
              className="font-display flex items-center gap-2 text-lg font-bold tracking-tight"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
              UYOTA
            </Link>

            <nav className="hidden items-center gap-4 text-sm sm:flex">
              <Link
                href="/orders"
                className="text-muted-foreground transition-colors hover:text-white"
              >
                Orders
              </Link>
              <Link
                href="/orders/new"
                className="text-muted-foreground transition-colors hover:text-white"
              >
                + New Link
              </Link>
              <Link
                href="/settings"
                className="text-muted-foreground transition-colors hover:text-white"
              >
                Payout Bank
              </Link>
              <Link
                href={`/v/${vendor.handle}`}
                target="_blank"
                className="text-[#F97316] transition-colors hover:underline"
              >
                Public Trust Link ↗
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-muted-foreground hidden text-xs md:inline">
              {vendor.businessName}
            </span>
            <form action={signOutVendor}>
              <Button
                variant="outline"
                size="sm"
                type="submit"
                className="border-[#27272A]"
              >
                Sign Out
              </Button>
            </form>
          </div>
        </div>
      </header>

      {children}
    </div>
  );
}
