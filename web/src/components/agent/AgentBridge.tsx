"use client";

import * as React from "react";
import { createAgent, registerTools } from "@ui-sdk/react/agent";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    createAlertDialogController,
} from "@ui-sdk/react/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

type Ask = (sentence: string, signal: AbortSignal) => Promise<boolean>;

let ask: Ask | null = null;
let bridge: ReturnType<typeof createAgent> | null = null;

// One bridge for the app. A marked step waits for the person; with nobody on the page to ask, it is refused.
export function agentBridge() {
    bridge ??= createAgent({
        allow: (step, { signal }) => {
            if (!step.confirm) return true;
            return ask ? ask(step.confirm, signal) : false;
        },
    });
    return bridge;
}

export function AgentBridge() {
    const [controller] = React.useState(() => createAlertDialogController<string>());
    React.useEffect(() => {
        ask = (sentence, signal) => controller.open({ payload: sentence, signal }).then((result) => result.returnValue === "allow");
        // The bridge's allow has already asked the person about every marked step.
        const unregister = registerTools(agentBridge(), { allow: () => true });
        return () => {
            unregister();
            ask = null;
        };
    }, [controller]);

    return (
        <AlertDialog controller={controller}>
            <AlertDialogBackdrop className="fixed inset-0 bg-slate-900/20 transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-150" />
            {/* Hidden from the agent, so it can never answer its own question. */}
            <AlertDialogContent<string>
                data-agent-hidden
                className="fixed inset-0 m-auto h-fit w-[min(28rem,calc(100vw-2rem))] border border-slate-200 bg-white p-5 text-slate-900 shadow-[0_25px_50px_-12px_rgb(15_23_42/0.10)] motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-150 motion-safe:data-starting-style:scale-[0.97] motion-safe:data-ending-style:scale-[0.97]"
            >
                {(state) =>
                    state.payload && (
                        <>
                            <AlertDialogTitle className="text-base font-semibold leading-snug">Allow the assistant to do this?</AlertDialogTitle>
                            <AlertDialogDescription className="mt-1.5 text-sm leading-relaxed text-slate-600">
                                {state.payload.replace(/[.\s]*$/, ".")}
                            </AlertDialogDescription>
                            <div className="mt-5 flex flex-wrap justify-end gap-2">
                                <AlertDialogClose className={buttonVariants({ variant: "outline" })}>Do not allow</AlertDialogClose>
                                <AlertDialogClose value="allow" className={buttonVariants()}>
                                    Allow
                                </AlertDialogClose>
                            </div>
                        </>
                    )
                }
            </AlertDialogContent>
        </AlertDialog>
    );
}
