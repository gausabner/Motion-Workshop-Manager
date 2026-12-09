"use client";

import { useTransition } from "react";
import { revokeShareLinkAction } from "@/lib/messaging/actions";
import { useConfirm } from "@/components/ui/confirm";

/** Asked first, because it stops a customer opening a document they were sent. */
export function RevokeLinkButton({ tenant, shareLinkId }: { tenant: string; shareLinkId: string }) {
    const [pending, start] = useTransition();
    const ask = useConfirm();

    async function withdraw() {
        const yes = await ask({
            title: "Withdraw this link?",
            description: "The customer will no longer be able to open it. Send a new link if they need it again.",
            confirm: "Withdraw the link",
            tone: "danger",
        });
        if (yes) start(() => revokeShareLinkAction(tenant, shareLinkId));
    }

    return (
        <button type="button" onClick={withdraw} disabled={pending} className="text-xs text-slate-600 hover:text-red-700 disabled:opacity-60">
            {pending ? "Withdrawing…" : "Withdraw link"}
        </button>
    );
}
