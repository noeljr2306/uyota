const PAYSTACK_BASE_URL = "https://api.paystack.co";

function getPaystackHeaders() {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "PAYSTACK_SECRET_KEY is not configured in environment variables."
    );
  }
  return {
    Authorization: `Bearer ${secretKey}`,
    "Content-Type": "application/json",
  };
}

interface PaystackResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface PaystackBank {
  id: number;
  name: string;
  code: string;
  active: boolean;
}

/**
 * Fetches active Nigerian banks supported by Paystack.
 */
export async function listNigerianBanks(): Promise<PaystackBank[]> {
  const res = await fetch(
    `${PAYSTACK_BASE_URL}/bank?country=nigeria&perPage=100`,
    {
      headers: getPaystackHeaders(),
      next: { revalidate: 86400 }, // Cache bank list for 24h
    }
  );
  const json = (await res.json()) as PaystackResponse<PaystackBank[]>;
  if (!res.ok || !json.status) {
    throw new Error(
      json.message || "Failed to fetch Nigerian banks from Paystack."
    );
  }
  return json.data.filter((b) => b.active);
}

/**
 * Resolves a 10-digit NUBAN account number against a bank code to confirm account name.
 */
export async function resolveBankAccount(
  accountNumber: string,
  bankCode: string
) {
  const params = new URLSearchParams({
    account_number: accountNumber,
    bank_code: bankCode,
  });

  const res = await fetch(
    `${PAYSTACK_BASE_URL}/bank/resolve?${params.toString()}`,
    {
      headers: getPaystackHeaders(),
      cache: "no-store",
    }
  );

  const json = (await res.json()) as PaystackResponse<{
    account_number: string;
    account_name: string;
    bank_id: number;
  }>;

  if (!res.ok || !json.status) {
    throw new Error(json.message || "Could not verify bank account details.");
  }

  return json.data;
}

/**
 * Registers a vendor bank account as a Paystack Transfer Recipient for automated milestone payouts.
 */
export async function createTransferRecipient(params: {
  name: string;
  accountNumber: string;
  bankCode: string;
  metadata?: Record<string, unknown>;
}) {
  const res = await fetch(`${PAYSTACK_BASE_URL}/transferrecipient`, {
    method: "POST",
    headers: getPaystackHeaders(),
    body: JSON.stringify({
      type: "nuban",
      name: params.name,
      account_number: params.accountNumber,
      bank_code: params.bankCode,
      currency: "NGN",
      metadata: params.metadata,
    }),
  });

  const json = (await res.json()) as PaystackResponse<{
    recipient_code: string;
    details: {
      account_number: string;
      account_name: string;
      bank_code: string;
      bank_name: string;
    };
  }>;

  if (!res.ok || !json.status) {
    throw new Error(
      json.message || "Failed to create Paystack transfer recipient."
    );
  }

  return json.data;
}

/**
 * Initializes a Paystack checkout session for the buyer's full order deposit.
 */
export async function initializeOrderCheckout(params: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}) {
  const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: getPaystackHeaders(),
    body: JSON.stringify({
      email: params.email,
      amount: params.amountKobo,
      reference: params.reference,
      callback_url: params.callbackUrl,
      channels: ["card", "bank_transfer", "ussd"],
      metadata: params.metadata,
    }),
  });

  const json = (await res.json()) as PaystackResponse<{
    authorization_url: string;
    access_code: string;
    reference: string;
  }>;

  if (!res.ok || !json.status) {
    throw new Error(json.message || "Failed to initialize Paystack checkout.");
  }

  return json.data;
}

/**
 * Disburses an individual milestone tranche to the vendor's Paystack recipient code.
 * Uses `reference` as Paystack's built-in transfer idempotency key.
 */
export async function initiateMilestoneTransfer(params: {
  amountKobo: number;
  recipientCode: string;
  reference: string;
  reason: string;
}) {
  const res = await fetch(`${PAYSTACK_BASE_URL}/transfer`, {
    method: "POST",
    headers: getPaystackHeaders(),
    body: JSON.stringify({
      source: "balance",
      amount: params.amountKobo,
      recipient: params.recipientCode,
      reference: params.reference, // Must be unique per tranche payout
      reason: params.reason,
      currency: "NGN",
    }),
  });

  const json = (await res.json()) as PaystackResponse<{
    transfer_code: string;
    reference: string;
    status: string;
  }>;

  if (!res.ok || !json.status) {
    throw new Error(
      json.message || "Failed to initiate milestone payout transfer."
    );
  }

  return json.data;
}
