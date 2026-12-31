import type { IServiceDeps } from './service-deps.interface.ts';
import type { Services } from './services.interface.ts';

/** What a manifest is given to make its services from. */
export interface IModuleDeps extends IServiceDeps {
    /**
     * The services of the modules before this one in the registry: the very objects that
     * `ctx.services` holds. Asking for one that is not there yet throws.
     */
    services: Services;
}
