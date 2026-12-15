import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE = "uyota_vendor_session";

function getJwtSecret() {
  const secret =
    process.env.SESSION_SECRET ||
    "uyota-dev-fallback-secret-change-in-prod-32chars";
  return new TextEncoder().encode(secret);
}

export async function createVendorSession(vendorId: string, email: string) {
  const token = await new SignJWT({ vendorId, email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getJwtSecret());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function destroyVendorSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getAuthenticatedVendor() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const vendorId = payload.vendorId as string | undefined;
    if (!vendorId) return null;

    return await prisma.vendor.findUnique({
      where: { id: vendorId },
    });
  } catch {
    return null;
  }
}
