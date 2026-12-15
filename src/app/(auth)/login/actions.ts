"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { KycTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createVendorSession, destroyVendorSession } from "@/lib/auth/session";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  businessName: z.string().min(2).optional(),
  phone: z.string().min(10).optional(),
});

export async function signInOrRegisterVendor(rawInput: unknown) {
  const parsed = LoginSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const email = parsed.data.email.toLowerCase().trim();
  let vendor = await prisma.vendor.findUnique({ where: { email } });

  if (!vendor) {
    if (!parsed.data.businessName || !parsed.data.phone) {
      return {
        success: false,
        needsOnboarding: true,
        error:
          "New brand detected—enter your brand name and WhatsApp number to create your account.",
      };
    }

    const baseHandle = parsed.data.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const handle = `${baseHandle}-${Math.floor(100 + Math.random() * 900)}`;

    vendor = await prisma.vendor.create({
      data: {
        email,
        businessName: parsed.data.businessName.trim(),
        handle,
        phone: parsed.data.phone.trim(),
        kycTier: KycTier.UNVERIFIED,
      },
    });
  }

  await createVendorSession(vendor.id, vendor.email);
  return { success: true };
}

export async function signOutVendor() {
  await destroyVendorSession();
  redirect("/login");
}
