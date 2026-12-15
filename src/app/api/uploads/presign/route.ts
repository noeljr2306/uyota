import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createProofUploadUrl } from "@/lib/storage/r2";

const PresignSchema = z.object({
  orderId: z.string().min(5),
  contentType: z.string().min(3),
  fileExtension: z.string().min(2).max(6),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = PresignSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid upload request." },
        { status: 400 }
      );
    }

    const result = await createProofUploadUrl(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate upload URL.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
