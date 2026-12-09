"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteTemplateAction, duplicateTemplateAction, setTemplateActiveAction } from "@/lib/inspections/template-actions";

/** One row's buttons. Each says which template it acts on: a list of "Duplicate, Switch off, Delete" is otherwise the same six words over and over. */
export function TemplateRowActions({ tenant, id, name, active, used }: { tenant: string; id: string; name: string; active: boolean; used: number }) {
    const which = <span className="sr-only"> {name}</span>;
    const [message, setMessage] = useState<string>();
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [pending, start] = useTransition();
    const run = (work: () => Promise<{ ok: boolean; message?: string } | void>) => start(async () => {
        setMessage(undefined);
        const result = await work();
        if (result && !result.ok) setMessage(result.message);
    });
    return (
        <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1">
                <Button type="button" size="sm" variant="ghost" className="h-7" disabled={pending} onClick={() => run(() => duplicateTemplateAction(tenant, id))}>Duplicate{which}</Button>
                <Button type="button" size="sm" variant="ghost" className="h-7" disabled={pending} onClick={() => run(() => setTemplateActiveAction(tenant, id, !active))}>{active ? "Switch off" : "Switch on"}{which}</Button>
                {used === 0 && (confirmDelete ? (
                    <>
                        <Button type="button" size="sm" variant="ghost" className="h-7 text-red-700" disabled={pending} onClick={() => run(() => deleteTemplateAction(tenant, id))}>Delete it{which}</Button>
                        <Button type="button" size="sm" variant="ghost" className="h-7" onClick={() => setConfirmDelete(false)}>Keep</Button>
                    </>
                ) : (
                    <Button type="button" size="sm" variant="ghost" className="h-7 text-slate-500" onClick={() => setConfirmDelete(true)}>Delete{which}</Button>
                ))}
            </div>
            {message && <p className="max-w-xs text-right text-xs text-red-600" role="alert">{message}</p>}
        </div>
    );
}
