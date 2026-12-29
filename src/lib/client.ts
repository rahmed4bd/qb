export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string>,
  ) {
    super(message);
  }
}

/** ব্রাউজার থেকে নিজেদের API ডাকার ছোট সহায়ক */
export async function api<T = unknown>(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body: object = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new RequestError("ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। আবার চেষ্টা করুন।", 0, {});
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new RequestError(
      data.error ?? "কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।",
      res.status,
      data.fields ?? {},
    );
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}
