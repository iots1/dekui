/** The `contracts` module. */
import type { AppModule } from '@dekui/desktop-shell';

import { ContractFileService } from './api/contract-file.service.ts';
import { ContractService } from './api/contract.service.ts';
import { t } from './contracts.text.ts';
import { createContractsPresenter } from './presenter/contracts.presenter.ts';
import { createLeasePresenter } from './presenter/lease.presenter.ts';

interface ContractsServices {
    contracts: ContractService;
    contractFiles: ContractFileService;
}

declare module '@dekui/desktop-shell' {
    interface Services extends ContractsServices {}
}

const contracts: AppModule = {
    id: 'contracts',
    services: (deps): ContractsServices => ({
        contracts: new ContractService(deps),
        contractFiles: new ContractFileService(deps),
    }),
    routes: [
        {
            name: 'contracts.list',
            path: 'contracts',
            title: t('Rental contracts'),
            create: createContractsPresenter,
        },
        {
            name: 'contracts.document',
            path: 'contracts/:contract',
            title: t('Rental contract'),
            create: createLeasePresenter,
        },
    ],
    commands: (app) => [
        {
            id: 'contracts.list',
            title: t('Rental contracts'),
            run: () => app.workspace.open('contracts.list'),
        },
    ],
    launcher: [
        {
            icon: 'template',
            mark: 'Co',
            title: t('Rental contracts'),
            detail: t('Write, print and sign a monthly lease'),
            command: 'contracts.list',
        },
    ],
};

export default contracts;
