import { cn } from "@/lib/utils";

export type SaveResult = { ok: boolean; text: string } | null | undefined;

/**
 * "Saved", or why not, in one place and one look. The status line is always on
 * the page, so a screen reader hears it change; a refusal is an alert, read
 * out when it appears.
 */
export function SaveStatus({ status, className }: { status: SaveResult; className?: string }) {
    return (
        <div className={cn("text-sm", className)}>
            <p role="status" className="text-teal-700">
                {status?.ok ? status.text : ""}
            </p>
            {status && !status.ok && (
                <p role="alert" className="text-red-700">
                    {status.text}
                </p>
            )}
        </div>
    );
}
