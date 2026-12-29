export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const { bootstrapDatabase } = await import("@/db/bootstrap");
    await bootstrapDatabase();
  } catch (error) {
    console.error("Database bootstrap failed:", error);
  }
}
