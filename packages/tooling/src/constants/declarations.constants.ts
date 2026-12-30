/** Applications add to these by name, through `declare module`, so they take no prefix. */
export const INTERFACES_EXTENDED_BY_APPS: readonly string[] = ['Services'];

export const SHAPE_FILE: RegExp = /^(.+)\.(interface|type)\.ts$/;
