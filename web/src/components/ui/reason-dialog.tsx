"use client";

import * as React from "react";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type ReasonDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The question, naming the record: "Void INV-1020?" */
    title: string;
    /** What pressing the button does, and what cannot be undone. */
    consequence: React.ReactNode;
    /** The field's label, e.g. "Reason for voiding". */
    label: string;
    /** The field's form name, as the server action reads it. */
    name: string;
    hint?: string;
    placeholder?: string;
    minLength?: number;
    /** The verb on the agreeing button: "Void INV-1020", never "OK". */
    confirm: string;
    /** What an assistant must ask the person before pressing it, from app state. */
    agent: string;
    destructive?: boolean;
    /** Runs the action. Returns a refusal to show, or nothing when it went through. */
    onConfirm: (form: FormData) => Promise<string | void | undefined>;
    /** A selector for where focus goes after closing, when no trigger opened it (a menu item, say). */
    finalFocus?: string;
};

/**
 * A question that needs a reason before it runs: voiding, deleting, reversing.
 * The reason is what the audit entry is worth reading for a year later, so it
 * is required, and the consequence is stated before the button.
 */
export function ReasonDialog({
    open, onOpenChange, title, consequence, label, name, hint, placeholder, minLength = 3, confirm, agent, destructive = true, onConfirm, finalFocus,
}: ReasonDialogProps) {
    const [problem, setProblem] = React.useState<string>();
    const [pending, start] = React.useTransition();

    function submit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const reason = String(form.get(name) ?? "").trim();
        if (reason.length < minLength) {
            setProblem(minLength > 1 ? `Give a reason of at least ${minLength} characters.` : "Give a reason.");
            return;
        }
        form.set(name, reason);
        setProblem(undefined);
        start(async () => {
            const refused = await onConfirm(form);
            if (refused) setProblem(refused);
            else onOpenChange(false);
        });
    }

    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (pending) return;
                if (!next) setProblem(undefined);
                onOpenChange(next);
            }}
        >
            <AlertDialogBackdrop className="fixed inset-0 bg-slate-900/20 transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-150" />
            <AlertDialogContent
                finalFocus={finalFocus}
                className="fixed inset-0 m-auto h-fit w-[min(30rem,calc(100vw-2rem))] border border-slate-200 bg-white p-5 text-slate-900 shadow-[0_25px_50px_-12px_rgb(15_23_42/0.10)] motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-150 motion-safe:data-starting-style:scale-[0.97] motion-safe:data-ending-style:scale-[0.97]"
            >
                <AlertDialogTitle className="text-base font-semibold leading-snug">{title}</AlertDialogTitle>
                <AlertDialogDescription className="mt-1.5 text-sm leading-relaxed text-slate-700">{consequence}</AlertDialogDescription>
                <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
                    <Field invalid={problem ? true : undefined} className="space-y-1">
                        <FieldLabel className="block text-xs text-slate-600">{label}</FieldLabel>
                        <Textarea name={name} required rows={2} placeholder={placeholder} className="text-sm" autoFocus />
                        {hint && <FieldDescription className="text-xs leading-snug text-slate-600">{hint}</FieldDescription>}
                    </Field>
                    {problem && <p role="alert" className="border-l-2 border-red-700 pl-2 text-sm text-red-700">{problem}</p>}
                    <div className="flex flex-wrap justify-end gap-2">
                        <AlertDialogClose className={buttonVariants({ variant: "outline" })} disabled={pending}>Cancel</AlertDialogClose>
                        <Button
                            type="submit"
                            disabled={pending}
                            data-agent-confirm={agent}
                            className={cn(destructive && "bg-red-700 text-white hover:bg-red-800")}
                        >
                            {pending ? "Working…" : confirm}
                        </Button>
                    </div>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
}
