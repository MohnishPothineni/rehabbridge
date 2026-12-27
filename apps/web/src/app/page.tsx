import { HomeBoard } from "@/components/HomeBoard";
import { fetchReferenceCases, fetchSessionDetail } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ cases, source }, hero] = await Promise.all([
    fetchReferenceCases(),
    fetchSessionDetail("case-a-knee-valgus"),
  ]);

  if (!hero.session) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-display text-2xl font-bold">Reference cases unavailable</h1>
        <p className="mt-2 text-[var(--ink-muted)]">
          Start the FastAPI server on port 8000 and refresh this page.
        </p>
      </main>
    );
  }

  return <HomeBoard cases={cases} heroCase={hero.session} dataSource={source} />;
}
