/**
 * Who may open each page of the module and do what in it, as the server names it. It counts only for
 * a user whose session lists `permissions`, and hiding is a courtesy: the server refuses.
 */
export const CONTRACTS_PERMISSIONS = {
    list: 'page:view_contracts',
    document: 'page:view_contract_document',
    create: 'contract:create',
    /** A draft only: a signed contract is not rewritten. */
    update: 'contract:update',
    delete: 'contract:delete',
    sign: 'contract:sign',
    end: 'contract:end',
    attachFile: 'contract_file:create',
    /** A scan shows who the tenant is, so reading it is asked for apart from the page. */
    readFile: 'contract_file:read',
    removeFile: 'contract_file:delete',
} as const;
