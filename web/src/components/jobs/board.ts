import { createChange, createTransfer, definePrimitive, transferMessage, type ChangeDetails, type TransferDraft, type TransferLists, type TransferReason } from "@ui-sdk/core";

export type BoardChange = ChangeDetails<TransferReason> & { key?: string; from?: string; to?: string };

type BoardOptions = {
    lists?: TransferLists;
    defaultLists?: TransferLists;
    onListsChange?: (lists: TransferLists, details: BoardChange) => void;
    order?: () => string[];
    itemLabel?: (key: string) => string | undefined;
    listLabel?: (list: string) => string | undefined;
};

// A press on a control inside a card is that control's, never the start of a move.
const fromControl = (event: Event, el: HTMLElement | null | undefined) =>
    event.target !== el && (event.target as Element | null)?.closest?.("a, button, input, select, textarea, [role=combobox]") != null;

/**
 * Job cards in status columns. A card moves by keyboard (Space picks it up,
 * Left and Right change column, Space drops it, Escape puts it back) or by
 * dragging its grip; each move is announced, and the board reports it once.
 */
export const jobBoard = definePrimitive({
    name: "job-board",
    options: {
        lists: "value",
        defaultLists: "value",
        onListsChange: "callback",
        order: "callback",
        itemLabel: "callback",
        listLabel: "callback",
    },
    controlled: ["lists"],
    state: (options: BoardOptions) => ({
        lists: options.lists ?? options.defaultLists ?? {},
        moving: null as TransferDraft | null,
    }),
    sync: (options) => (options.lists === undefined ? {} : { lists: options.lists }),
    api: (context) => {
        const change = createChange(context);
        const transfer = createTransfer(context, {
            key: "lists",
            draft: "moving",
            set: (value, details) => change("lists", value, details),
            order: () => context.options().order?.() ?? Object.keys(context.store.get().lists),
            label: (key) => context.options().itemLabel?.(key),
            listLabel: (list) => context.options().listLabel?.(list),
            message: (m) => (m.type === "drop" ? `${m.label} dropped in ${m.list}.` : transferMessage(m)),
        });
        return {
            transfer,
            /** Moves a job to a column at once, as the card's own Move does. */
            moveTo: (key: string, list: string) => transfer.move(key, list, 0),
        };
    },
    slots: (slot) => ({
        root: slot({
            role: "region",
            state: (state, { api }) => ({ lists: api.transfer.lists(state), moving: state.moving?.key ?? null }),
        }),
        column: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, part) => ({ "data-target": state.moving && state.moving.lists[part.key]?.includes(state.moving.key) ? "" : undefined }),
            bind: (el, { api, key }) => api.transfer.bindList(el, key),
        }),
        card: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, part) => ({
                tabindex: "0",
                "data-moving": state.moving?.key === part.key && !state.moving.pointer ? "" : undefined,
                "data-dragging": state.moving?.key === part.key && state.moving.pointer ? "" : undefined,
            }),
            on: {
                keydown: (event, { el, api, key }) => {
                    if (fromControl(event, el)) return;
                    api.transfer.keydown(event as KeyboardEvent, key);
                },
            },
            bind: (el, { api, key }) => api.transfer.bindItem(el, key),
        }),
        grip: slot<{ value: string }>({
            props: { value: "string" },
            attrs: () => ({ "aria-hidden": "true" }),
            on: { pointerdown: (event, { api, key }) => api.transfer.pointerdown(event as PointerEvent, key) },
        }),
    }),
    agent: { actions: ["moveTo"] },
});
