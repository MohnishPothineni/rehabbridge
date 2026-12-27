import { notFound } from "next/navigation";
import { SessionStudio } from "@/components/SessionStudio";
import { fetchSessionDetail } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { session, source } = await fetchSessionDetail(id);

  if (!session) {
    notFound();
  }

  return <SessionStudio session={session} dataSource={source} />;
}
