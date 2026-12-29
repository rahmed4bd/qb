export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

/** সব API রুটের জন্য একই রকম ত্রুটি-উত্তর */
export function handle<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json(
          { error: error.message, fields: error.fields },
          { status: error.status },
        );
      }
      console.error(error);
      return Response.json(
        { error: "সার্ভারে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।" },
        { status: 500 },
      );
    }
  };
}

/**
 * JSON content-type is mandatory: a cross-site page cannot send it without a
 * CORS preflight, which is what protects these cookie-authenticated routes from CSRF.
 */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "অনুরোধের ধরন সঠিক নয়।");
  }
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "পাঠানো তথ্য পড়া যায়নি।");
  }
  return body as Record<string, unknown>;
}

export function parseId(value: string): number {
  if (!/^\d{1,9}$/.test(value)) throw new ApiError(404, "খুঁজে পাওয়া যায়নি।");
  return Number(value);
}
