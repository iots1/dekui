/** The `contracts` module. */
import type { IAppModule } from '@dekui/desktop-shell';

import { t } from './contracts.text.ts';
import { CONTRACTS_PERMISSIONS } from './domain/constants/permissions.constants.ts';
import { CONTRACTS_ROUTES } from './domain/constants/routes.constants.ts';
import { ContractFileRepository } from './infrastructure/repositories/contract-file.repository.ts';
import { ContractRepository } from './infrastructure/repositories/contract.repository.ts';
import type { IContractsServices } from './interfaces/contracts-services.interface.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IContractsServices {}
}

const contracts: IAppModule = {
    id: 'contracts',
    services: (deps): IContractsServices => ({
        contracts: new ContractRepository(deps),
        contractFiles: new ContractFileRepository(deps),
    }),
    routes: [
        {
            name: CONTRACTS_ROUTES.list,
            path: 'contracts',
            title: t('Rental contracts'),
            permission: CONTRACTS_PERMISSIONS.list,
            create: async (ctx) =>
                (await import('./presenter/contracts.presenter.ts')).createContractsPresenter(ctx),
        },
        {
            name: CONTRACTS_ROUTES.document,
            path: 'contracts/:contract',
            title: t('Rental contract'),
            permission: CONTRACTS_PERMISSIONS.document,
            create: async (ctx) =>
                (await import('./presenter/lease.presenter.ts')).createLeasePresenter(ctx),
        },
    ],
    commands: (app) => [
        {
            id: CONTRACTS_ROUTES.list,
            title: t('Rental contracts'),
            permission: CONTRACTS_PERMISSIONS.list,
            run: () => app.workspace.open(CONTRACTS_ROUTES.list),
        },
    ],
    launcher: [
        {
            icon: 'template',
            mark: 'Co',
            title: t('Rental contracts'),
            detail: t('Write, print and sign a monthly lease'),
            command: CONTRACTS_ROUTES.list,
        },
    ],
};

export default contracts;
