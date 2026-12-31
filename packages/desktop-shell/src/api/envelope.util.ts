/** Is an answer of the server the envelope it promises to be? */

import { guardOf, isFlag, isNumber, isText, listOf, undefinedOr } from '../utils/guard.util.ts';
import { isRecord } from '../utils/object.util.ts';
import type { Guard } from '../utils/types/guard.type.ts';
import type { IDownloadLink } from './interfaces/download-link.interface.ts';
import type { IErrorBody } from './interfaces/error-body.interface.ts';
import type { IErrorObject } from './interfaces/error-object.interface.ts';
import type { ILinks } from './interfaces/links.interface.ts';
import type { IMeta } from './interfaces/meta.interface.ts';
import type { IPagination } from './interfaces/pagination.interface.ts';
import type { IResource } from './interfaces/resource.interface.ts';
import type { IStatus } from './interfaces/status.interface.ts';
import type { ISuccessBody } from './interfaces/success-body.interface.ts';
import type { IUploadTicket } from './interfaces/upload-ticket.interface.ts';

const isStatus: Guard<IStatus> = guardOf<IStatus>({ code: isNumber, message: isText });

const isPagination: Guard<IPagination> = guardOf<IPagination>({
    page: isNumber,
    page_size: isNumber,
    total: isNumber,
    total_records: isNumber,
    total_pages: isNumber,
    is_large_dataset: undefinedOr(isFlag),
});

const isMeta: Guard<IMeta> = guardOf<IMeta>({
    timestamp: isText,
    pagination: undefinedOr(isPagination),
    warnings: undefinedOr(
        listOf(guardOf<{ code: string; detail: string }>({ code: isText, detail: isText })),
    ),
});

const isLinks: Guard<ILinks> = guardOf<ILinks>({
    self: isText,
    first: undefinedOr(isText),
    last: undefinedOr(isText),
    prev: undefinedOr(isText),
    next: undefinedOr(isText),
});

export const isResource: Guard<IResource> = guardOf<IResource>({
    type: isText,
    id: isText,
    attributes: isRecord,
});

const isErrorObject: Guard<IErrorObject> = guardOf<IErrorObject>({
    code: isText,
    title: isText,
    detail: isText,
    source: undefinedOr(
        guardOf<NonNullable<IErrorObject['source']>>({
            pointer: undefinedOr(isText),
            parameter: undefinedOr(isText),
        }),
    ),
    meta: undefinedOr(isRecord),
});

export const isErrorBody: Guard<IErrorBody> = guardOf<IErrorBody>({
    status: isStatus,
    errors: listOf(isErrorObject),
    meta: isMeta,
});

/** `data` is a resource object, or a list of them: the caller says which. */
export const successBodyOf = <Data>(isData: Guard<Data>): Guard<ISuccessBody<Data>> =>
    guardOf<ISuccessBody<Data>>({ status: isStatus, data: isData, meta: isMeta, links: isLinks });

export const isUploadTicket: Guard<IUploadTicket> = guardOf<IUploadTicket>({
    upload_url: isText,
    object_key: isText,
});

export const isDownloadLink: Guard<IDownloadLink> = guardOf<IDownloadLink>({ url: isText });
