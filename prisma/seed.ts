import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { KycTier } from "@prisma/client";

async function main() {
  const vendor = await prisma.vendor.upsert({
    where: { handle: "krove-studio" },
    update: {},
    create: {
      businessName: "KROVÉ Studio",
      handle: "krove-studio",
      email: "hello@krovestudio.test",
      phone: "+2348000000001",
      bio: "Bespoke streetwear and made-to-order pieces.",
      instagramHandle: "@krove.studio",
      kycTier: KycTier.UNVERIFIED,
    },
  });

  console.log("Seeded vendor:", vendor.businessName, `(/v/${vendor.handle})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
