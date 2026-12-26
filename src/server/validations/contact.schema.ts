import { z } from "zod";
import { CONTACT_LIMITS, CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";

export const contactSchema = z.object({
  name: z
    .string({ error: "Please enter your name" })
    .trim()
    .min(1, "Please enter your name")
    .max(CONTACT_LIMITS.name, `Name must be at most ${CONTACT_LIMITS.name} characters`),
  email: z
    .string({ error: "Please enter your email" })
    .trim()
    .toLowerCase()
    .max(CONTACT_LIMITS.email, "That email is too long")
    .email("Please enter a valid email"),
  topic: z.enum(Object.keys(CONTACT_TOPICS) as [ContactTopic, ...ContactTopic[]], { error: "Please pick a topic" }),
  message: z
    .string({ error: "Please write a message" })
    .trim()
    .min(CONTACT_LIMITS.messageMin, `Please write at least ${CONTACT_LIMITS.messageMin} characters`)
    .max(CONTACT_LIMITS.message, `Message must be at most ${CONTACT_LIMITS.message} characters`),
  /** Hidden field: people leave it empty, spam bots fill it in. */
  website: z.string().max(200).optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;
