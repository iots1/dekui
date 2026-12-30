/** Applications add to these by name, through `declare module`, so they take no prefix. */
export const INTERFACES_EXTENDED_BY_APPS: readonly string[] = ['Services'];

export const SHAPE_FILE: RegExp = /^(.+)\.(interface|type)\.ts$/;

export const CONSTANTS_FILE: RegExp = /\.constants\.ts$/;

/** How a constant is written. What is worked out when a program starts takes camelCase instead. */
export const CONSTANT_NAME: RegExp = /^[A-Z][A-Z0-9_]*$/;
