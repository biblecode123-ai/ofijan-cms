import { redirect } from "next/navigation";

/** Old URL: legacy ad creation now lives under /admin/ads/legacy. */
export default function LegacyCreateRedirect() {
  redirect("/admin/ads/legacy/create");
}
