import { z } from "zod";

export const updateClaimStatusSchema = z.object({
  status: z.enum(["UNREVIEWED", "VERIFIED", "WEAK_EVIDENCE", "CONTRADICTED"]),
  note: z.string().max(2000).optional(),
});

export const createClaimCommentSchema = z.object({
  body: z.string().min(1).max(4000),
});
