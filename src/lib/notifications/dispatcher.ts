import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

interface MilestoneAlertInput {
  orderSlug: string;
  orderTitle: string;
  vendorName: string;
  vendorPhone: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string | null;
  eventType:
    | "ORDER_FUNDED"
    | "STAGE_2_PROOF_UPLOADED"
    | "ORDER_DELIVERED_INSPECTION"
    | "ORDER_COMPLETED"
    | "DISPUTE_OPENED";
  headline: string;
  bodyText: string;
}

/**
 * Formats Nigerian phone numbers (+234... or 080...) into E.164 digits without '+' for Meta WhatsApp API.
 */
function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}

async function sendWhatsAppAlert(params: {
  toPhone: string;
  headline: string;
  bodyText: string;
  orderUrl: string;
}) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `[WhatsApp Mock -> ${params.toPhone}] ${params.headline}: ${params.bodyText}`
      );
    }
    return;
  }

  const recipient = normalizeWhatsAppPhone(params.toPhone);

  // Uses a pre-approved Meta Utility Template named `uyota_order_update` with 3 body variables
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: {
          name: "uyota_order_update",
          language: { code: "en" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: params.headline },
                { type: "text", text: params.bodyText },
                { type: "text", text: params.orderUrl },
              ],
            },
          ],
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    console.error("WhatsApp Cloud API error:", errText);
  }
}

async function sendEmailReceipt(params: {
  toEmail: string;
  subject: string;
  headline: string;
  bodyText: string;
  orderUrl: string;
}) {
  if (!resend) {
    if (process.env.NODE_ENV === "development") {
      console.log(`[Email Mock -> ${params.toEmail}] ${params.subject}`);
    }
    return;
  }

  await resend.emails.send({
    from: "Uyota Escrow <updates@uyota.app>",
    to: params.toEmail,
    subject: params.subject,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 10px;">
        <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #6b7280; margin: 0 0 8px;">Uyota Protected Escrow</p>
        <h2 style="font-size: 20px; margin: 0 0 12px; color: #111827;">${params.headline}</h2>
        <p style="font-size: 15px; line-height: 1.6; color: #374151; margin: 0 0 20px;">${params.bodyText}</p>
        <a href="${params.orderUrl}" style="display: inline-block; background: #111827; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 500; font-size: 14px;">
          View Live Order Timeline
        </a>
      </div>
    `,
  });
}

export async function dispatchMilestoneNotifications(
  input: MilestoneAlertInput
) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const orderUrl = `${appUrl}/o/${input.orderSlug}`;

  const tasks: Promise<unknown>[] = [
    sendWhatsAppAlert({
      toPhone: input.buyerPhone,
      headline: input.headline,
      bodyText: input.bodyText,
      orderUrl,
    }),
    sendWhatsAppAlert({
      toPhone: input.vendorPhone,
      headline: input.headline,
      bodyText: input.bodyText,
      orderUrl,
    }),
  ];

  if (input.buyerEmail) {
    tasks.push(
      sendEmailReceipt({
        toEmail: input.buyerEmail,
        subject: `${input.headline} — ${input.orderTitle}`,
        headline: input.headline,
        bodyText: input.bodyText,
        orderUrl,
      })
    );
  }

  await Promise.allSettled(tasks);
}
