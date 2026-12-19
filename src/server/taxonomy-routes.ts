import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { taxonomyService, type TaxonomyKind } from "@/server/services/taxonomy.service";
import { taxonomyCreateSchema, taxonomyMoveSchema, taxonomyUpdateSchema } from "@/server/validations/taxonomy.schema";

/**
 * Admin route handlers for the category list.
 */
type Params = { params: Promise<{ id: string }> };

export function taxonomyCollectionRoutes(kind: TaxonomyKind) {
  return {
    /** The list with how often each item is used. */
    async GET() {
      const { response } = await requireAdmin();
      if (response) return response;
      try {
        return ok(await taxonomyService.listWithUsage(kind));
      } catch (error) {
        return handleServiceError(error);
      }
    },

    /** Body: { name, icon } */
    async POST(req: Request) {
      const { response } = await requireAdmin();
      if (response) return response;
      const body = await parseBody(req, taxonomyCreateSchema);
      if (body.response) return body.response;
      try {
        return ok(await taxonomyService.create(kind, body.data), HTTP_STATUS.CREATED);
      } catch (error) {
        return handleServiceError(error);
      }
    },
  };
}

export function taxonomyItemRoutes(kind: TaxonomyKind) {
  return {
    /** Body: any of { name, icon, active } */
    async PATCH(req: Request, { params }: Params) {
      const { response } = await requireAdmin();
      if (response) return response;
      const body = await parseBody(req, taxonomyUpdateSchema);
      if (body.response) return body.response;
      try {
        return ok(await taxonomyService.update(kind, (await params).id, body.data));
      } catch (error) {
        return handleServiceError(error);
      }
    },

    /** Only unused items can be deleted; used ones are turned off instead. */
    async DELETE(_req: Request, { params }: Params) {
      const { response } = await requireAdmin();
      if (response) return response;
      try {
        await taxonomyService.remove(kind, (await params).id);
        return ok({ deleted: true });
      } catch (error) {
        return handleServiceError(error);
      }
    },
  };
}

/** Body: { direction: "up" | "down" } */
export function taxonomyMoveRoute(kind: TaxonomyKind) {
  return async function POST(req: Request, { params }: Params) {
    const { response } = await requireAdmin();
    if (response) return response;
    const body = await parseBody(req, taxonomyMoveSchema);
    if (body.response) return body.response;
    try {
      await taxonomyService.move(kind, (await params).id, body.data.direction);
      return ok({ moved: true });
    } catch (error) {
      return handleServiceError(error);
    }
  };
}
