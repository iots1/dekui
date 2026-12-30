import type { IDataGrid } from '@dekui/desktop-shell';

/** A search box over a grid: typing filters, the arrows drive the grid, Escape clears. */
export function connectSearch<Row>(
    input: HTMLInputElement,
    grid: IDataGrid<Row>,
    onFilter: () => void,
): void {
    input.setAttribute('aria-controls', grid.id);
    input.addEventListener('input', () => {
        onFilter();
    });
    input.addEventListener('keydown', (event) => {
        if (grid.handleKey(event)) return;
        if (event.key === 'Escape' && input.value !== '') {
            event.preventDefault();
            input.value = '';
            onFilter();
        }
    });
}
