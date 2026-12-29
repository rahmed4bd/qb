import { destroySession } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";

export const POST = handle(async (req: Request) => {
  await readJson(req);
  await destroySession();
  return Response.json({ ok: true });
});
