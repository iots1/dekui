import type { ApiClient } from '../../api/api-client.service.ts';

/** What a module builds its services from. */
export interface IServiceDeps {
    /** The only way a module reads or writes data. */
    api: ApiClient;
}
