import { createChange, createTransfer, definePrimitive, type ChangeDetails, type TransferDraft, type TransferLists, type TransferMessage, type TransferReason } from "@ui-sdk/core";

export type WeekChange = ChangeDetails<TransferReason> & { key?: string; from?: string; to?: string };

type Options = {
    lists?: TransferLists;
    onListsChange?: (lists: TransferLists, details: WeekChange) => void;
    order?: () => string[];
    editable?: boolean;
    itemLabel?: (key: string) => string | undefined;
    listLabel?: (list: string) => string | undefined;
    message?: (message: TransferMessage) => string;
};

/**
 * The week's bookings in day columns, on ui-sdk's transfer: Space picks a
 * booking up, Left and Right change the day, Space puts it down and Escape
 * puts it back, or drag it. Each step is read out.
 */
export const diaryWeek = definePrimitive({
    name: "diary-week",
    options: {
        lists: "value",
        onListsChange: "callback",
        order: "callback",
        editable: "value",
        itemLabel: "callback",
        listLabel: "callback",
        message: "callback",
    },
    controlled: ["lists"],
    state: (options: Options) => ({ lists: options.lists ?? {}, moving: null as TransferDraft | null }),
    sync: (options) => (options.lists === undefined ? {} : { lists: options.lists }),
    api: (context) => {
        const change = createChange(context);
        const transfer = createTransfer(context, {
            key: "lists",
            draft: "moving",
            set: (value, details) => change("lists", value, details),
            order: () => context.options().order?.() ?? Object.keys(context.store.get().lists),
            disabled: () => context.options().editable === false,
            label: (key) => context.options().itemLabel?.(key),
            listLabel: (list) => context.options().listLabel?.(list),
            message: (m) => context.options().message?.(m) ?? `${m.label}, ${m.list}.`,
            createAutoScroll: false,
        });
        return { transfer };
    },
    slots: (slot) => ({
        root: slot({ state: (state, { api }) => ({ lists: api.transfer.lists(state), moving: state.moving?.key ?? null }) }),
        day: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, part) => ({ "data-target": state.moving && state.moving.lists[part.key]?.includes(state.moving.key) ? "" : undefined }),
            bind: (el, { api, key }) => api.transfer.bindList(el, key),
        }),
        booking: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, part) => ({
                tabindex: "0",
                "data-moving": state.moving?.key === part.key && !state.moving.pointer ? "" : undefined,
                "data-dragging": state.moving?.key === part.key && state.moving.pointer ? "" : undefined,
            }),
            on: {
                keydown: (event, { api, key }) => api.transfer.keydown(event as KeyboardEvent, key),
                pointerdown: (event, { api, key }) => api.transfer.pointerdown(event as PointerEvent, key),
            },
            bind: (el, { api, key }) => api.transfer.bindItem(el, key),
        }),
    }),
});
