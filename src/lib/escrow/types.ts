import { z } from "zod";
import { FeeBearer } from "@prisma/client";

export const OrderSpecsSchema = z.object({
  size: z.string().min(1, "Size or dimensions are required"),
  color: z.string().min(1, "Color specification is required"),
  material: z.string().optional(),
  customNotes: z.string().max(1000).optional(),
});

export const CreateOrderSchema = z
  .object({
    buyerName: z.string().min(2, "Buyer name is required"),
    buyerPhone: z.string().min(10, "Valid phone number is required").max(16),
    buyerEmail: z.string().email().optional().or(z.literal("")),
    title: z.string().min(3, "Order title is required").max(120),
    description: z.string().max(1000).optional(),
    specs: OrderSpecsSchema,
    deliveryDeadline: z.coerce.date().refine((date) => date > new Date(), {
      message: "Delivery deadline must be in the future",
    }),
    itemAmountNaira: z.number().min(10000, "Minimum order amount is ₦10,000"),
    feeBearer: z.nativeEnum(FeeBearer).default(FeeBearer.SPLIT),
    stage1Pct: z.number().int().min(10).max(60).default(40),
    stage2Pct: z.number().int().min(0).max(70).default(30),
    stage3Pct: z.number().int().min(10).max(80).default(30),
  })
  .refine((data) => data.stage1Pct + data.stage2Pct + data.stage3Pct === 100, {
    message: "Milestone percentages must add up to 100%",
    path: ["stage1Pct"],
  });

export type OrderSpecs = z.infer<typeof OrderSpecsSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
