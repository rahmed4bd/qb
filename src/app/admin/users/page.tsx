import { count, desc } from "drizzle-orm";
import { UserActions } from "@/components/admin-tools";
import { Pagination } from "@/components/question-list";
import { db } from "@/db";
import { users } from "@/db/schema";
import { pageAdmin } from "@/lib/auth";
import { bn, formatDate } from "@/lib/format";

const PER_PAGE = 30;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const admin = await pageAdmin("/admin/users");
  const [{ total }] = await db.select({ total: count() }).from(users);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const requested = Math.floor(Number((await searchParams).page)) || 1;
  const page = Math.min(Math.max(1, requested), pages);
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.id))
    .limit(PER_PAGE)
    .offset((page - 1) * PER_PAGE);

  return (
    <>
      <h2 className="mb-4 text-xl">{bn(total)} জন সদস্য</h2>
      <ul className="divide-y divide-omr-line border-y border-omr-line">
        {rows.map((u) => (
          <li key={u.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
            <div className="min-w-0">
              <p className="font-semibold">{u.name}</p>
              <p className="break-all text-sm text-muted">{u.email}</p>
              <p className="text-sm text-muted">যোগ দিয়েছেন {formatDate(u.createdAt)}</p>
            </div>
            {u.id === admin.id ? (
              <p className="font-medium">আপনি, অ্যাডমিন</p>
            ) : (
              <UserActions id={u.id} name={u.name} role={u.role} />
            )}
          </li>
        ))}
      </ul>
      <Pagination page={page} pages={pages} hrefFor={(p) => `/admin/users?page=${p}`} />
    </>
  );
}
