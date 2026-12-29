import { requireAdmin } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { createTerm } from "@/lib/taxonomy";

type Ctx = { params: Promise<{ kind: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const body = await readJson(req);
  const id = await createTerm((await ctx.params).kind, body);
  return Response.json({ id }, { status: 201 });
});
