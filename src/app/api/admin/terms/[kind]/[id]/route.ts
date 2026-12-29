import { requireAdmin } from "@/lib/auth";
import { handle, parseId, readJson } from "@/lib/http";
import { deleteTerm, renameTerm } from "@/lib/taxonomy";

type Ctx = { params: Promise<{ kind: string; id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { kind, id } = await ctx.params;
  const body = await readJson(req);
  await renameTerm(kind, parseId(id), body.name);
  return Response.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { kind, id } = await ctx.params;
  await deleteTerm(kind, parseId(id));
  return Response.json({ ok: true });
});
