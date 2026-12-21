import { z } from "zod";
import { isValidIcon } from "@/lib/icons";
import { TAXONOMY_NAME_MAX, taxonomyNameError } from "@/lib/taxonomy";

const name = z
  .string({ error: "Please add a name" })
  .trim()
  .superRefine((value, ctx) => {
    const message = taxonomyNameError(value);
    if (message) ctx.addIssue({ code: "custom", message });
  })
  .pipe(z.string().max(TAXONOMY_NAME_MAX));

const icon = z.string({ error: "Please pick an icon" }).trim().refine(isValidIcon, "Please pick an icon from the list");

export const taxonomyCreateSchema = z.object({ name, icon });

export const taxonomyUpdateSchema = z
  .object({ name, icon, active: z.boolean() })
  .partial()
  .refine((input) => Object.keys(input).length > 0, "Nothing to update");

/** The whole list in its new order (drag and drop). */
export const taxonomyReorderSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i, "Invalid item")).min(1).max(500),
});

export const taxonomyMoveSchema = z.object({ direction: z.enum(["up", "down"]) });

export type TaxonomyCreateInput = z.infer<typeof taxonomyCreateSchema>;
export type TaxonomyUpdateInput = z.infer<typeof taxonomyUpdateSchema>;
