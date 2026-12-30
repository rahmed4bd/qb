import type { Metadata } from "next";
import { SetBuilder } from "@/components/set-builder";
import { CURRICULUM } from "@/lib/sets";
import { getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "সেট বিল্ডার" };

/** অ্যাডমিন: টপিক-ট্রি ব্রাউজ → প্রশ্ন-মাল্টি-সিলেক্ট → সেট-সেভ */
export default async function BuilderPage() {
  const taxonomy = await getTaxonomy();
  const allowed = new Map(CURRICULUM.map((c) => [c.subjectId, new Set(c.roots)]));
  const subjects = taxonomy.subjects
    .filter((s) => allowed.has(s.id))
    .map((s) => ({
      id: s.id,
      name: s.name,
      topics: s.topics
        .filter((t) => allowed.get(s.id)!.has(t.name))
        .map((t) => ({ id: t.id, name: t.name, children: t.children.map((c) => ({ id: c.id, name: c.name })) })),
    }));
  return <SetBuilder subjects={subjects} />;
}
