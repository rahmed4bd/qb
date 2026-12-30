import { and, asc, count, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { questions, subjects, topics } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { handle } from "@/lib/http";
import { inTopic } from "@/lib/questions";

const PAGE = 50;

type Parent = { name: string | null; sortOrder: number | null; id: number | null };

/** বিল্ডার-ব্রাউজ: ফিল্টারযোগ্য (subject/topic) প্রশ্ন-তালিকা, পাতা ধরে */
export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const url = new URL(req.url);
  const subjectId = Number(url.searchParams.get("subjectId")) || 0;
  const topicId = Number(url.searchParams.get("topicId")) || 0;
  const page = Math.max(0, Number(url.searchParams.get("page")) || 0);

  const parent = sql<Parent>`(select json_build_object('name', r.name, 'sortOrder', r.sort_order, 'id', r.id)
      from topics r where r.id = ${topics.parentId})`;

  const where: Array<SQL | undefined> = [eq(questions.status, "published")];
  if (subjectId) where.push(eq(questions.subjectId, subjectId));
  if (topicId) where.push(inTopic(topicId));

  const base = db
    .select({
      id: questions.id,
      text: questions.text,
      subject: subjects.name,
      topic: topics.name,
      parent,
    })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(topics, eq(topics.id, questions.topicId));

  const condition = and(...where) ?? sql`true`;
  const [{ total }] = await db
    .select({ total: count() })
    .from(questions)
    .where(condition);

  const rows = await base
    .where(condition)
    .orderBy(
      asc(sql`coalesce((select r.sort_order from topics r where r.id = ${topics.parentId}), ${topics.sortOrder})`),
      asc(sql`coalesce(${topics.parentId}, ${topics.id})`),
      asc(topics.sortOrder),
      asc(questions.id),
    )
    .limit(PAGE)
    .offset(page * PAGE);

  return Response.json({ total, page, questions: rows });
});
