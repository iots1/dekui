import type { IAppModule } from '../../core/interfaces/app-module.interface.ts';

export interface IStartFailure {
    appModule: IAppModule;
    error: unknown;
}
