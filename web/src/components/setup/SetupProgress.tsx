"use client";

import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/react/progress";

// A client part: the label is a function, and a server component cannot hand one over.
export function SetupProgress({ done, total }: { done: number; total: number }) {
    return (
        <Progress value={done} max={total} aria-label="Setup progress" getValueLabel={(v) => `${v ?? 0} of ${total} done`} className="w-32">
            <ProgressTrack className="h-1.5 bg-slate-200">
                <ProgressIndicator className="h-full w-(--progress-value) bg-teal-700 motion-safe:transition-[width] motion-safe:duration-300" />
            </ProgressTrack>
        </Progress>
    );
}
