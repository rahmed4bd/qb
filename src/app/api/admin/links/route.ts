import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sources } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { cleanText } from "@/lib/format";
import { fetchGoogleDoc, googleExportUrl } from "@/lib/gdocs";
import { ApiError, handle, readJson } from "@/lib/http";
import { importQuestions, readDefaults } from "@/lib/importer";
import { resolveTopic } from "@/lib/taxonomy";

/** Google Sheet বা Doc যাচাই, আর commit হলে সংযোগটি মনে রেখে প্রশ্ন আনা */
export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const body = await readJson(req);
  const link = cleanText(body.url);
  const { kind, url: exportUrl } = googleExportUrl(link);
  const defaults = readDefaults(body);
  const commit = body.commit === true;
  const name = cleanText(body.name).slice(0, 120);
  if (commit && !name) {
    throw new ApiError(422, "এই সংযোগের একটি নাম দিন।", { name: "এই সংযোগের একটি নাম দিন।" });
  }

  const result = await importQuestions({
    text: await fetchGoogleDoc(exportUrl),
    table: kind === "sheet" ? true : undefined,
    defaults,
    adminId: admin.id,
    commit,
  });
  if (!commit) return Response.json(result);

  const { subjectId, categoryId, topic, subTopic } = defaults;
  const topicId = subjectId
    ? await db.transaction((tx) => resolveTopic(tx, subjectId, topic, subTopic, true))
    : null;
  const values = {
    name,
    url: link,
    kind,
    exportUrl,
    subjectId: subjectId ?? null,
    categoryId: categoryId ?? null,
    topicId,
    lastSyncAt: new Date(),
    lastCount: result.imported,
  };
  const [linked] = await db
    .select({ id: sources.id })
    .from(sources)
    .where(eq(sources.exportUrl, exportUrl));
  if (linked) await db.update(sources).set(values).where(eq(sources.id, linked.id));
  else await db.insert(sources).values(values);
  return Response.json(result);
});
