/** The `contracts` module. */
import type { IAppModule } from '@dekui/desktop-shell';

import { ContractFileService } from './api/contract-file.service.ts';
import { ContractService } from './api/contract.service.ts';
import { t } from './contracts.text.ts';
import { CONTRACTS_ROUTES } from './domain/constants/routes.constants.ts';
import type { IContractsServices } from './interfaces/contracts-services.interface.ts';
import { createContractsPresenter } from './presenter/contracts.presenter.ts';
import { createLeasePresenter } from './presenter/lease.presenter.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IContractsServices {}
}

const contracts: IAppModule = {
    id: 'contracts',
    services: (deps): IContractsServices => ({
        contracts: new ContractService(deps),
        contractFiles: new ContractFileService(deps),
    }),
    routes: [
        {
            name: CONTRACTS_ROUTES.list,
            path: 'contracts',
            title: t('Rental contracts'),
            create: createContractsPresenter,
        },
        {
            name: CONTRACTS_ROUTES.document,
            path: 'contracts/:contract',
            title: t('Rental contract'),
            create: createLeasePresenter,
        },
    ],
    commands: (app) => [
        {
            id: CONTRACTS_ROUTES.list,
            title: t('Rental contracts'),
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
