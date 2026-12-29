export type Params = Record<string, string | string[] | undefined>;

export type FilterValues = {
  q: string;
  category: string;
  subject: string;
  topic: string;
  type: string;
  level: string;
  status: string;
  order: string;
};

/** ঠিকানার (URL) বাছাইগুলো পড়া; অচেনা মান উপেক্ষা করা হয় */
export function readFilters(params: Params) {
  const get = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };
  const id = (key: string) => (/^\d{1,9}$/.test(get(key)) ? Number(get(key)) : undefined);
  const oneOf = <T extends string>(key: string, allowed: readonly T[]) =>
    allowed.find((value) => value === get(key));

  const values: FilterValues = {
    q: get("q"),
    category: get("category"),
    subject: get("subject"),
    topic: get("topic"),
    type: get("type"),
    level: get("level"),
    status: get("status"),
    order: get("order"),
  };
  return {
    values,
    subjectId: id("subject"),
    topicId: id("topic"),
    filter: {
      q: values.q,
      categoryId: id("category"),
      type: oneOf("type", ["mcq", "written"]),
      difficulty: oneOf("level", ["easy", "medium", "hard"]),
      status: oneOf("status", ["published", "pending", "rejected"]),
      order: oneOf("order", ["new"]),
      page: id("page"),
    },
  };
}

export function withQuery(path: string, values: Partial<FilterValues>, page = 1): string {
  const query = new URLSearchParams(
    Object.entries(values).filter(([, value]) => value !== undefined && value !== ""),
  );
  if (page > 1) query.set("page", String(page));
  return query.size > 0 ? `${path}?${query}` : path;
}
