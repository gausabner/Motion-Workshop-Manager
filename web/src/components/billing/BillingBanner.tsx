import Link from "next/link";
import { Notice } from "@/components/ui/notice";
import type { Membership, Tenant } from "@prisma/client";
import type { TenantDb } from "@/lib/tenant-db";
import { can } from "@/lib/auth/permissions";
import { billingDay, readOnlyFrom, renewalRules, standing } from "@/lib/billing/periods";

/**
 * The line across the top of every screen when the MOTION subscription needs
 * attention.
 *
 * Read-only is shown to everybody, because everybody meets it — the advisor
 * whose invoice button stops working should not have to ask why. The grace
 * period warning goes to people who can pay, and nobody else: a mechanic
 * cannot do anything about it, and a warning a person cannot act on teaches
 * them to ignore the next one.
 *
 * Nothing is shown while the subscription is current or merely due soon. The
 * reminder email covers that, and a banner on every page a week before every
 * payment is noise.
 */
export async function BillingBanner({ tenant, membership, db }: { tenant: Tenant; membership: Membership; db: TenantDb }) {
    if (tenant.status !== "ACTIVE" && tenant.status !== "PAST_DUE") return null;
    const sub = await db.subscription.findUnique({ where: { tenantId: tenant.id }, select: { status: true, periodEndsAt: true } });
    const end = sub?.status === "ACTIVE" ? sub.periodEndsAt : null;
    const href = `/${tenant.slug}/dashboard/settings/billing`;

    if (tenant.status === "PAST_DUE") {
        return (
            <Notice tone="caution" className="mb-4">
                <span className="font-semibold">MOTION is read-only.</span> The subscription payment{end ? ` due ${billingDay(end)}` : ""} has not
                arrived. You can view, print and export everything; new quotes, job cards and invoices are paused until it is paid.{" "}
                <Link href={href} className="font-medium text-teal-700 underline-offset-2 hover:underline">
                    How to pay
                </Link>
            </Notice>
        );
    }

    if (!end || !can(membership, "settings:manage")) return null;
    const rules = renewalRules();
    const s = standing(end, new Date(), rules);
    if (s !== "grace" && s !== "overdue") return null;
    const lastDay = billingDay(readOnlyFrom(end, rules));
    // Not a live region: it is the same sentence on every page, and a screen reader would read it out on each one.
    return (
        <Notice tone="caution" className="mb-4">
            <span className="font-semibold">Your MOTION subscription was due on {billingDay(end)}.</span>{" "}
            {s === "grace"
                ? `If payment has not arrived by ${lastDay}, MOTION becomes read-only for new documents.`
                : `The time to pay ended on ${lastDay}, so MOTION will turn read-only for new documents until the payment arrives.`}{" "}
            <Link href={href} className="font-medium text-teal-700 underline-offset-2 hover:underline">
                Payment details
            </Link>
        </Notice>
    );
}
