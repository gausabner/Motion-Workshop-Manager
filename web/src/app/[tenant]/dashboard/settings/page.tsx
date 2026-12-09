import { redirect } from "next/navigation";
import { requireTenant } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { includes } from "@/lib/plans/features";
import { settingsNeeds, sidebarNavItems } from "@/components/settings/menu";

/**
 * Settings opens on the first page this person may use — Company profile for
 * an owner, Price matrices for a parts manager — rather than always on Company
 * profile, which answered "This needs permission" for everyone who does not
 * manage the workshop.
 */
export default async function SettingsIndexPage({ params }: { params: Promise<{ tenant: string }> }) {
    const { tenant: slug } = await params;
    const { membership, plan } = await requireTenant(slug);
    const first = sidebarNavItems.find((item) => can(membership, settingsNeeds(item.href)) && (!item.feature || includes(plan, item.feature)));
    redirect(`/${slug}/dashboard/settings/${first?.href ?? "company"}`);
}
