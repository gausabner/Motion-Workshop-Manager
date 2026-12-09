import { createChange, createSpans, definePrimitive, type Span, type SpanAction, type SpansDraft, type SpansMessage, type SpansReason } from "@ui-sdk/core";

export type DiarySpan = Span;
export type DiarySpanChange = { reason: SpansReason; id: string; action: SpanAction };

type Options = {
    spans?: DiarySpan[];
    onSpansChange?: (spans: DiarySpan[], details: DiarySpanChange) => void;
    min?: number;
    max?: number;
    step?: number;
    editable?: boolean;
    tracks?: () => string[];
    spanLabel?: (span: DiarySpan) => string;
    message?: (message: SpansMessage<DiarySpan>) => string;
};

/**
 * A day of bookings in mechanic lanes, on ui-sdk's spans: drag a booking or
 * its bottom edge, or use the keyboard. Up and Down move it a slot, Left and
 * Right to the next mechanic, Shift with Up or Down changes its length, and
 * every move is read out. Delete is the job card's business, not the diary's.
 */
export const diaryDay = definePrimitive({
    name: "diary-day",
    options: {
        spans: "value",
        onSpansChange: "callback",
        min: "value",
        max: "value",
        step: "value",
        editable: "value",
        tracks: "callback",
        spanLabel: "callback",
        message: "callback",
    },
    controlled: ["spans"],
    state: (options: Options) => ({ spans: options.spans ?? [], draft: null as SpansDraft<DiarySpan> | null }),
    sync: (options) => (options.spans === undefined ? {} : { spans: options.spans }),
    api: (context) => {
        const change = createChange(context);
        const spans = createSpans(context, {
            key: "spans",
            draft: "draft",
            set: (value, details) => change("spans", value, details),
            axis: "y",
            overlap: true,
            min: () => context.options().min ?? 0,
            max: () => context.options().max ?? 1440,
            step: () => context.options().step ?? 30,
            tracks: () => context.options().tracks?.() ?? [],
            disabled: () => context.options().editable === false,
            label: (span) => context.options().spanLabel?.(span) ?? span.id,
            message: (m) => context.options().message?.(m) ?? `${m.label} moved.`,
            createAutoScroll: false,
        });
        return { spans };
    },
    slots: (slot) => ({
        root: slot({ state: (state, { api }) => ({ spans: api.spans.spans(state) }) }),
        track: slot<{ value: string }>({
            props: { value: "string" },
            bind: (el, { api, key }) => api.spans.bindTrack(el, key),
        }),
        span: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, { api, key }) => api.spans.spanAttrs(state, key),
            bind: (el, { api, key }) => api.spans.bindSpan(el, key),
            on: {
                pointerdown: (event, { api, key }) => api.spans.spanPointerdown(event as PointerEvent, key),
                keydown: (event, { api, key }) => {
                    const e = event as KeyboardEvent;
                    if (e.key === "Delete" || e.key === "Backspace") return;
                    api.spans.keydown(e, key);
                },
            },
        }),
    }),
});
