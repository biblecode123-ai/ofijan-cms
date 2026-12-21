import { redirect } from "next/navigation";

/** Old URL: legacy ad editing now lives under /admin/ads/legacy. */
export default async function LegacyEditRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/ads/legacy/edit/${encodeURIComponent(id)}`);
}
