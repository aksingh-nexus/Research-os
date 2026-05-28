import { z } from "zod";

export const createChatSchema = z.object({
  title: z.string().min(1).max(200).optional(),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(8000),
});
