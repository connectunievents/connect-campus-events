import { requireUniRole } from "@/lib/auth";
import { saveEvent } from "@/app/admin/actions";
import { EventBrief } from "@/components/admin/event-brief";

export const metadata = { title: "New event" };

export default async function NewEvent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireUniRole(slug, ["admin", "organizer"]);
  return (
    <main>
      <h2 className="mb-1 text-2xl font-bold">New event</h2>
      <p className="mb-5 text-sm text-muted">Four quick questions first. They fill in the form for you and find sponsors that fit.</p>
      <EventBrief slug={slug} action={saveEvent.bind(null, slug, null)} />
    </main>
  );
}
