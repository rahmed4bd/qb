/**
 * ডেটাবেজ বুটস্ট্র্যাপ একবার নিজে হাতে চালানোর স্ক্রিপ্ট।
 * ব্যবহার: DATABASE_URL="postgresql://..." npx tsx scripts/bootstrap-once.ts
 * সার্ভার চালু হওয়ার সময় instrumentation যা করে, এটিও তা-ই করে —
 * idempotent (বারবার চালালেও ডুপ্লিকেট হয় না)।
 */
const { bootstrapDatabase } = await import("@/db/bootstrap");

const started = Date.now();
await bootstrapDatabase();
console.log(`bootstrap completed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
process.exit(0);
