import { z } from "zod";

export const markReadSchema = z.object({
  id: z
    .string()
    .regex(/^[a-f\d]{24}$/i, "Invalid notification")
    .optional(),
});

export const notificationListQuerySchema = z.object({ before: z.coerce.date().optional() });

/** A Firebase Installation ID (FID) of the browser that turned push on. */
export const pushDeviceSchema = z.object({
  fid: z
    .string()
    .trim()
    .min(10, "Invalid device")
    .max(512, "Invalid device")
    .regex(/^[\w:-]+$/, "Invalid device"),
});
