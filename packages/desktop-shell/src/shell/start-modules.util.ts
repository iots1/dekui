/** The start of the modules. One that fails stays closed, and does not take the others with it. */
import type { IAppModule } from '../core/interfaces/app-module.interface.ts';
import type { ICommand } from '../core/interfaces/command.interface.ts';
import type { ILauncherEntry } from '../core/interfaces/launcher-entry.interface.ts';
import type { IStartFailure } from './interfaces/start-failure.interface.ts';

/** Starts them together. Answers with those that failed, once every one has started or failed. */
export async function startModules(
    modules: IAppModule[],
    start: (appModule: IAppModule) => Promise<void> | undefined,
): Promise<IStartFailure[]> {
    const outcomes = await Promise.allSettled(
        // `async`, so that what is thrown before there is a promise is a failure of that module too.
        modules.map(async (appModule) => {
            await start(appModule);
        }),
    );
    return modules.flatMap((appModule, i) => {
        const outcome = outcomes[i];
        if (outcome?.status !== 'rejected') return [];
        const error: unknown = outcome.reason;
        return [{ appModule, error }];
    });
}

/** What the user knows a module by. */
export const titleOf = ({ id, launcher, routes }: IAppModule): string =>
    launcher?.[0]?.title ?? routes?.[0]?.title ?? id;

/**
 * The commands of a module that did not start: each says so in place of what it does. They are
 * kept, because the dock and the saved icons lead to them, and because they name the permission.
 */
export function closedCommands(
    launcher: ILauncherEntry[],
    make: () => ICommand[],
    tell: () => void,
): ICommand[] {
    try {
        return make().map((command) => ({ ...command, run: tell }));
    } catch {
        // They may be made of what the start was to bring.
        return launcher.flatMap(({ command: id, title }) =>
            id === undefined ? [] : [{ id, title, run: tell }],
        );
    }
}
