/**
 * The pretend server as an action of this context meets it: its tables and those of the contexts an
 * action reads, on rows of a test's own.
 */
import {
    ApiClient,
    createMockFetch,
    type IMockAction,
    type IMockRefusal,
    type IMockResource,
    type MockSession,
} from '@dekui/desktop-shell';

import { mockResources as guestBc } from '../../guest-bc/mock/index.ts';
import { mockResources as propertyBc } from '../../property-bc/mock/index.ts';
import { mockResources as appointmentBc } from '../mock/index.ts';

/** The same action, whose second write fails: a server that stops between the two. */
const stoppingAfterOneWrite = (action: IMockAction): IMockAction => ({
    ...action,
    run: (request, tables): Promise<IMockRefusal | null> => {
        let writes = 0;
        const count = (): void => {
            writes += 1;
            if (writes > 1) throw new Error('The server stopped halfway');
        };
        return action.run(request, {
            ...tables,
            create: (type, values): Promise<string> => {
                count();
                return tables.create(type, values);
            },
            update: (type, id, values): Promise<void> => {
                count();
                return tables.update(type, id, values);
            },
            remove: (type, id): Promise<void> => {
                count();
                return tables.remove(type, id);
            },
        });
    },
});

const stopping = (resource: IMockResource): IMockResource => ({
    ...resource,
    actions: Object.fromEntries(
        Object.entries(resource.actions ?? {}).map(([name, action]) => [
            name,
            stoppingAfterOneWrite(action),
        ]),
    ),
});

/** `session` is who asks; `isStopping` lets each action write once and then fail. */
export function office(
    rows: Readonly<Record<string, object[]>>,
    { session, isStopping = false }: { session?: MockSession; isStopping?: boolean } = {},
): {
    api: ApiClient;
    /** Every row of these tables as it is stored. */
    stored: () => string;
} {
    const saved = new Map<string, string>();
    const tables = [...guestBc, ...propertyBc, ...appointmentBc];
    const resources = (isStopping ? tables.map(stopping) : tables).map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(rows[resource.type] ?? []),
    }));
    const fetch = createMockFetch({
        resources,
        storage: {
            getItem: (key) => saved.get(key) ?? null,
            setItem: (key, value): void => {
                saved.set(key, value);
            },
        },
        prefix: '',
        basePath: '/api',
        ...(session === undefined ? {} : { session: (): MockSession => session }),
    });
    return {
        api: new ApiClient({ baseUrl: '/api', fetch }),
        stored: (): string =>
            JSON.stringify(Object.keys(rows).map((type) => saved.get(type) ?? null)),
    };
}
