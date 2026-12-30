import { h } from '@dekui/desktop-shell';

import { t } from '../rooms.text.ts';

/** One room on the plan, ready to be drawn. */
export interface RoomTile {
    id: string;
    number: string;
    type: string;
    /** Names the style, and `label` is what is read. */
    state: string;
    label: string;
    guest: string;
}

export interface FloorRow {
    floor: number;
    rooms: RoomTile[];
}

export interface RoomsView {
    el: HTMLElement;
    /** The room that has, or last had, the keyboard. */
    readonly current: string | null;
    focus: () => void;
    show: (floors: FloorRow[]) => void;
}

const STEPS: Record<string, [floors: number, rooms: number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
};

export function createRoomsView({ onOpen }: { onOpen: (id: string) => void }): RoomsView {
    const el = h('div', { class: 'room-plan', role: 'group', 'aria-label': t('Room plan') });
    let rows: HTMLButtonElement[][] = [];
    let current: string | null = null;

    const all = (): HTMLButtonElement[] => rows.flat();
    const tabStop = (): HTMLButtonElement | undefined =>
        all().find((button) => button.dataset['id'] === current) ?? all()[0];

    function move(from: HTMLButtonElement, [down, right]: [number, number]): void {
        const floor = rows.findIndex((row) => row.includes(from));
        const at = rows[floor]?.indexOf(from) ?? 0;
        const row = rows[floor + down];
        row?.[Math.max(0, Math.min(row.length - 1, at + right))]?.focus();
    }

    function tile(room: RoomTile): HTMLButtonElement {
        const button: HTMLButtonElement = h(
            'button',
            {
                type: 'button',
                class: `room room--${room.state}`,
                tabindex: -1,
                dataset: { id: room.id },
                onclick: () => onOpen(room.id),
                onfocus: () => {
                    current = room.id;
                    for (const other of all()) other.tabIndex = other === button ? 0 : -1;
                },
                onkeydown: (event) => {
                    if (event.ctrlKey || event.metaKey || event.altKey) return;
                    const step = STEPS[event.key];
                    if (step === undefined) return;
                    event.preventDefault();
                    move(button, step);
                },
            },
            h('strong', {}, room.number),
            h('small', {}, room.type),
            h('span', { class: 'room__state' }, room.label),
            h('small', { class: 'room__guest' }, room.guest),
        );
        return button;
    }

    return {
        el,
        get current(): string | null {
            return current;
        },
        focus: () => tabStop()?.focus(),
        show(floors): void {
            const hadFocus = el.contains(document.activeElement);
            rows = floors.map((floor) => floor.rooms.map(tile));
            el.replaceChildren(
                ...floors.map(({ floor }, i) =>
                    h(
                        'section',
                        { class: 'room-plan__floor' },
                        h('h2', {}, t('Floor {floor}', { floor })),
                        h('div', { class: 'room-plan__rooms' }, rows[i] ?? []),
                    ),
                ),
            );
            const stop = tabStop();
            if (stop === undefined) return;
            stop.tabIndex = 0;
            if (hadFocus) stop.focus();
        },
    };
}
