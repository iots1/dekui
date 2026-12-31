/** The services of every module, made once and shared. */
import type { IAppModule } from '../core/interfaces/app-module.interface.ts';
import type { IServiceDeps } from '../core/interfaces/service-deps.interface.ts';
import type { Services } from '../core/interfaces/services.interface.ts';

/** `services` as one module sees it: what is not built yet is an error, not `undefined`. */
const askedBy = (id: string, services: Services): Services =>
    new Proxy(services, {
        get(built, name): unknown {
            if (typeof name === 'string' && !(name in built)) {
                throw new Error(
                    `The module "${id}" asks for the service "${name}", which no module before it in the registry provides`,
                );
            }
            return Reflect.get(built, name);
        },
    });

/** Builds in the order of `modules`. Two that give a service the same name are an error. */
export function buildServices(modules: IAppModule[], { api }: IServiceDeps): Services {
    // The kit declares no service, so `{}` is all of them here. Applications add theirs by
    // `declare module`, and the compiler cannot count whether a module provides each one.
    const services: Services = {};
    const owners = new Map<string, string>();
    for (const { id, services: make } of modules) {
        const made = make?.({ api, services: askedBy(id, services) }) ?? {};
        for (const name of Object.keys(made)) {
            const owner = owners.get(name);
            if (owner !== undefined) {
                throw new Error(
                    `The modules "${owner}" and "${id}" both provide the service "${name}"`,
                );
            }
            owners.set(name, id);
        }
        Object.assign(services, made);
    }
    return services;
}
