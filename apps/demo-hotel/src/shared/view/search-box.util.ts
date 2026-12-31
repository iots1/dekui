import type { IDataGrid } from '@dekui/desktop-shell';

/**
 * A search box over a grid: typing filters, the arrows drive the grid, Escape clears. A list that
 * the server answers gives `hold`, which keeps a key until its rows are there.
 */
export function connectSearch<Row>(
    input: HTMLInputElement,
    grid: IDataGrid<Row>,
    onFilter: () => void,
    hold?: (event: KeyboardEvent) => boolean,
): void {
    input.setAttribute('aria-controls', grid.id);
    input.addEventListener('input', () => {
        onFilter();
    });
    input.addEventListener('keydown', (event) => {
        if (hold?.(event) === true || grid.handleKey(event)) return;
        if (event.key === 'Escape' && input.value !== '') {
            event.preventDefault();
            input.value = '';
            onFilter();
        }
    });
}
