/**
 * The files of a new page: a list with search, sorting and paging, and a dialog that adds and
 * edits, on screen in Thai and English. `code` and `name` are sample fields, to be replaced by the
 * real ones; `name` shows how a field in two languages is written.
 */

/** Every spelling of the page's name that the templates use. */
export interface PageNames {
    /** The folder of the bounded context, such as 'guest-bc'. */
    context: string;
    module: string;
    page: string;
    /** 'index' for the first page of a module, the page's name for the others. */
    viewName: string;
    record: string;
    /** Quoted, ready to stand in the code. */
    title: string;
    Page: string;
    Record: string;
    serviceKey: string;
    route: string;
}

export const manifest = ({ module, name }: { module: string; name: string }): string =>
    `/** The \`${module}\` module. */
import type { AppModule } from '@dekui/desktop-shell';

const ${name}: AppModule = {
    id: '${module}',
};

export default ${name};
`;

export const service = ({ page, record, Record }: PageNames): string =>
    `/** /${page} */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { ${Record}, ${Record}Draft } from '../domain/${record}.model.ts';

export class ${Record}Service {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<${Record}[]> {
        return this.#api.findAll<${Record}>('/${page}', { sort: 'code:asc' });
    }

    save(draft: ${Record}Draft, id?: string): Promise<${Record}> {
        return id === undefined
            ? this.#api.create<${Record}>('/${page}', draft)
            : this.#api.update<${Record}>(\`/${page}/\${encodeURIComponent(id)}\`, draft);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(\`/${page}/\${encodeURIComponent(id)}\`);
    }
}
`;

export const model = ({ Page, Record }: PageNames): string =>
    `import type { LocalizedText } from '@dekui/desktop-shell';

/** Sample fields: replace them with the real ones. */
export interface ${Record} {
    id: string;
    code: string;
    name: LocalizedText;
}

/** What is sent to the server: flat columns, one per language. */
export interface ${Record}Draft {
    code: string;
    name_th: string;
    name_en: string | null;
}

export function to${Record}Draft(values: Partial<${Record}Draft>): ${Record}Draft {
    const english = (values.name_en ?? '').trim();
    return {
        code: (values.code ?? '').trim(),
        name_th: (values.name_th ?? '').trim(),
        name_en: english === '' ? null : english,
    };
}

/** Back to the columns, to edit. */
export const to${Record}Form = ({ code, name }: ${Record}): ${Record}Draft => ({
    code,
    name_th: name.th ?? '',
    name_en: name.en,
});

export function search${Page}(rows: ${Record}[], keyword = ''): ${Record}[] {
    const needle = keyword.trim().toLowerCase();
    return rows.filter(({ code, name }) =>
        [code, name.th, name.en].some((text) => text?.toLowerCase().includes(needle) === true),
    );
}
`;

export const view = ({ module, page, record, Page, Record, title }: PageNames): string =>
    `import { createDataGrid, h, localized, type DataGrid } from '@dekui/desktop-shell';

import type { ${Record} } from '../domain/${record}.model.ts';
import { t } from '../${module}.text.ts';

export interface ${Page}View {
    el: HTMLElement;
    grid: DataGrid<${Record}>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: ${Record}[], options?: { reset?: boolean }) => void;
}

interface ${Page}ViewOptions {
    onFilter: () => void;
    onOpen: (row: ${Record}) => void;
    onAdd: () => void;
}

export function create${Page}View({ onFilter, onOpen, onAdd }: ${Page}ViewOptions): ${Page}View {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'toolbar__search',
        'aria-label': t('Search'),
        placeholder: t('Search by code or name'),
    });
    const grid = createDataGrid<${Record}>({
        emptyText: t('Nothing here'),
        onOpen,
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Code'),
                render: (row): string => row.code,
                sort: { value: (row): string => row.code },
            },
            {
                title: t('Name'),
                render: (row): string => localized(row.name),
                sort: { value: (row): string => localized(row.name) },
            },
        ],
    });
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

    return {
        el: h(
            'div',
            { class: 'list-page', 'data-page': '${page}' },
            h('h1', { class: 'sr-only' }, t(${title})),
            h(
                'div',
                { class: 'toolbar' },
                input,
                h(
                    'button',
                    { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                    t('Add'),
                    h('kbd', {}, 'Alt+A'),
                ),
            ),
            grid.el,
        ),
        grid,
        get keyword(): string {
            return input.value;
        },
        focus: () => input.focus(),
        show: (rows, options) => grid.setRows(rows, options),
    };
}
`;

export const dialog = ({ module, page, record, Record, title }: PageNames): string =>
    `import { openFormDialog, type FormSection } from '@dekui/desktop-shell';

import type { ${Record}Draft } from '../../domain/${record}.model.ts';
import { t } from '../../${module}.text.ts';

const SCHEMA: FormSection<${Record}Draft>[] = [
    {
        id: '${page}',
        title: t(${title}),
        groups: [
            {
                fields: [
                    { name: 'code', label: t('Code'), maxLength: 20, span: 4, required: true },
                    {
                        name: 'name_th',
                        label: t('Name (Thai)'),
                        maxLength: 255,
                        span: 8,
                        required: true,
                    },
                    { name: 'name_en', label: t('Name (English)'), maxLength: 255, span: 12 },
                ],
            },
        ],
    },
];

/** Takes what is being edited -> the form values, or null when cancelled. */
export const edit${Record} = (values?: ${Record}Draft): Promise<Partial<${Record}Draft> | null> =>
    openFormDialog({
        title: values === undefined ? t('Add') : t('Edit'),
        schema: SCHEMA,
        values,
    });
`;

export const presenter = ({
    module,
    viewName,
    record,
    Page,
    Record,
    serviceKey,
}: PageNames): string =>
    `import { localized, messageOf, type Page, type PageContext } from '@dekui/desktop-shell';

import {
    search${Page},
    to${Record}Draft,
    to${Record}Form,
    type ${Record},
} from '../domain/${record}.model.ts';
import { t } from '../${module}.text.ts';
import { create${Page}View } from '../view/${viewName}.view.ts';
import { edit${Record} } from '../view/components/${record}-dialog.component.ts';

export function create${Page}Presenter(ctx: PageContext): Page {
    const { ${serviceKey} } = ctx.services;
    let rows: ${Record}[] | null = null;

    const view = create${Page}View({
        onFilter: () => render({ reset: true }),
        onOpen: (row) => void edit(row),
        onAdd: () => void edit(),
    });
    const render = (options?: { reset?: boolean }): void => {
        // Until the list is here, a filter has nothing to say about it.
        if (rows !== null) view.show(search${Page}(rows, view.keyword), options);
    };

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            rows = await ${serviceKey}.findAll();
            render();
        } catch (error) {
            const message = messageOf(error);
            if (!view.grid.showLoadError(message, () => void load())) ctx.toast(message, 'error');
        }
    }

    /** Writes, then reads the list again. */
    async function change(write: () => Promise<unknown>, done: string): Promise<void> {
        try {
            await write();
            ctx.toast(done, 'success');
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    async function edit(row?: ${Record}): Promise<void> {
        const values = await edit${Record}(row === undefined ? undefined : to${Record}Form(row));
        if (values === null) return;
        await change(() => ${serviceKey}.save(to${Record}Draft(values), row?.id), t('Saved'));
    }

    async function remove(): Promise<void> {
        const row = view.grid.current;
        if (row === null) return;
        const ok = await ctx.dialog({
            title: t('Delete this record?'),
            body: \`\${row.code} \${localized(row.name)}\`,
            actions: [
                { label: t('Delete'), value: true, key: 'Y' },
                { label: t('Cancel'), value: null, key: 'B', primary: true },
            ],
        });
        if (ok === true) await change(() => ${serviceKey}.remove(row.id), t('Deleted'));
    }

    return {
        el: view.el,
        keymap: [
            { keys: ['Alt+A', 'Enter'], label: t('Add'), run: () => edit() },
            { keys: ['Alt+D'], label: t('Delete'), run: remove },
            { keys: ['Alt+R'], label: t('Sort'), run: view.grid.openSortMenu },
            { keys: ['PageDown'], label: t('Next page'), run: (): void => view.grid.turn(1) },
            { keys: ['PageUp'], label: t('Previous page'), run: (): void => view.grid.turn(-1) },
            { keys: ['Escape'], label: t('Close'), run: () => ctx.workspace.close(ctx.win) },
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
`;

/** A page without a table of its own: the presenter fills the view with what it asks for. */
export const blankView = ({ module, page, Page, title }: PageNames): string =>
    `import { h } from '@dekui/desktop-shell';

import { t } from '../${module}.text.ts';

export interface ${Page}View {
    el: HTMLElement;
    focus: () => void;
}

/** Draws what it is given. Take callbacks (onOpen, onChange) to report what the user did. */
export function create${Page}View(): ${Page}View {
    const el = h(
        'div',
        { class: 'list-page', 'data-page': '${page}', tabindex: '-1' },
        h('h1', {}, t(${title})),
    );
    return { el, focus: () => el.focus() };
}
`;

export const blankPresenter = ({ module, viewName, Page }: PageNames): string =>
    `import type { Page, PageContext } from '@dekui/desktop-shell';

import { t } from '../${module}.text.ts';
import { create${Page}View } from '../view/${viewName}.view.ts';

export function create${Page}Presenter(ctx: PageContext): Page {
    const view = create${Page}View();

    return {
        el: view.el,
        keymap: [
            { keys: ['Escape'], label: t('Close'), run: () => ctx.workspace.close(ctx.win) },
        ],
        focusDefault: view.focus,
    };
}
`;

/** The words of a page without a table. */
export const BLANK_WORDS: Record<string, string> = { Close: 'ปิด' };

/** The words every generated page shows, with their Thai. */
export const WORDS: Record<string, string> = {
    Code: 'รหัส',
    Name: 'ชื่อ',
    'Name (Thai)': 'ชื่อ (ไทย)',
    'Name (English)': 'ชื่อ (อังกฤษ)',
    Search: 'ค้นหา',
    'Search by code or name': 'ค้นด้วยรหัสหรือชื่อ',
    'Nothing here': 'ยังไม่มีข้อมูล',
    Add: 'เพิ่ม',
    Edit: 'แก้ไข',
    Saved: 'บันทึกแล้ว',
    'Delete this record?': 'ลบรายการนี้?',
    Delete: 'ลบ',
    Cancel: 'ยกเลิก',
    Deleted: 'ลบแล้ว',
    Sort: 'เรียงลำดับ',
    'Next page': 'หน้าถัดไป',
    'Previous page': 'หน้าก่อน',
    Close: 'ปิด',
};

export const text = (module: string): string =>
    `/** The words of the ${module} module: the English text on screen, and its Thai. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

const THAI = {} as const;

export const t: Translate<keyof typeof THAI> = createTranslator(THAI);
`;

export const seed = (): string =>
    `[
    { "code": "A01", "name_th": "ตัวอย่างที่หนึ่ง", "name_en": "First sample" },
    { "code": "A02", "name_th": "ตัวอย่างที่สอง", "name_en": "Second sample" }
]
`;

/** The table the pretend backend keeps for the page. */
export const resource = ({ page }: PageNames): string =>
    `{
    type: '${page}',
    columns: ['code', 'name_th', 'name_en'],
    required: ['code', 'name_th'],
    unique: ['code'],
    seed: seedFrom('data/${page}.json'),
}`;

export const test = (
    { context, module, page, record, Page, Record }: PageNames,
    { hasMock }: { hasMock: boolean },
): string => {
    const imports = `import assert from 'node:assert/strict';
import { test } from 'node:test';
`;
    const rules = `import {
    search${Page},
    to${Record}Draft,
} from '../src/modules/${context}/${module}/domain/${record}.model.ts';

test('${page}: a search matches the code or the name in either language', () => {
    const rows = [
        { id: '1', code: 'A1', name: { th: 'หนึ่ง', en: 'First' } },
        { id: '2', code: 'B2', name: { th: 'สอง', en: null } },
    ];
    assert.deepEqual(search${Page}(rows, ' b2 '), [rows[1]]);
    assert.deepEqual(search${Page}(rows, 'FIRST'), [rows[0]]);
    assert.deepEqual(search${Page}(rows, 'สอง'), [rows[1]]);
    assert.deepEqual(search${Page}(rows), rows);
});

test('${page}: typed text is trimmed, and an empty optional field is null', () => {
    assert.deepEqual(to${Record}Draft({ code: ' A1 ', name_th: 'ก ', name_en: ' ' }), {
        code: 'A1',
        name_th: 'ก',
        name_en: null,
    });
});
`;
    if (!hasMock) return `${imports}\n${rules}`;
    return `${imports}import { ApiClient, createMockFetch } from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { ${Record}Service } from '../src/modules/${context}/${module}/api/${record}.service.ts';
${rules}
const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

test('${page}: saving adds, then changes, and removing takes it out', async () => {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve([]),
    }));
    const fetch = createMockFetch({ resources, storage: memory(), prefix: '', basePath: '/api' });
    const service = new ${Record}Service({ api: new ApiClient({ baseUrl: '/api', fetch }) });

    const added = await service.save({ code: 'A1', name_th: 'ก', name_en: null });
    await service.save({ code: 'A1', name_th: 'ก', name_en: 'A' }, added.id);
    assert.deepEqual(
        (await service.findAll()).map((row) => row.name),
        [{ th: 'ก', en: 'A' }],
    );
    await service.remove(added.id);
    assert.deepEqual(await service.findAll(), []);
});
`;
};

export const component = (name: string): string =>
    `import { h } from '@dekui/desktop-shell';

export interface ${name} {
    el: HTMLElement;
    show: (text: string) => void;
}

/** Draws what show() is given. Take callbacks (onOpen, onRemove) to report what the user did. */
export function create${name}({ label }: { label: string }): ${name} {
    const content = h('p');

    return {
        el: h('section', { class: 'panel', 'aria-label': label }, content),
        show(text): void {
            content.textContent = text;
        },
    };
}
`;
