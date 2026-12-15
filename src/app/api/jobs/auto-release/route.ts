import { NextRequest, NextResponse } from "next/server";
import { Receiver } from "@upstash/qstash";
import { ActorType } from "@prisma/client";
import {
  releaseStage2Milestone,
  releaseStage3FinalSettlement,
} from "@/lib/escrow/milestones";

const receiver = new Receiver({
  currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY || "",
  nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY || "",
});

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("upstash-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing QStash signature" },
      { status: 401 }
    );
  }

  const isValid = await receiver
    .verify({
      signature,
      body: rawBody,
    })
    .catch(() => false);

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid QStash signature" },
      { status: 401 }
    );
  }

  const payload = JSON.parse(rawBody) as {
    orderId: string;
    stage: "STAGE_2" | "STAGE_3";
  };

  if (payload.stage === "STAGE_2") {
    const result = await releaseStage2Milestone({
      orderId: payload.orderId,
      actorType: ActorType.SYSTEM,
      reason:
        "24-hour proof-of-work review window elapsed without dispute. Auto-releasing Stage 2.",
    });
    return NextResponse.json({ ok: true, result });
  }

  if (payload.stage === "STAGE_3") {
    const result = await releaseStage3FinalSettlement({
      orderId: payload.orderId,
      actorType: ActorType.SYSTEM,
      reason:
        "48-hour delivery inspection window elapsed without dispute. Auto-settling Stage 3.",
    });
    return NextResponse.json({ ok: true, result });
  }

  return NextResponse.json({ error: "Unknown stage timer" }, { status: 400 });
}
