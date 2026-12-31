export const PACKAGES_URL_PATH = '/packages/';

/** How many ports the dev server tries, from the usual one, before it gives up. */
export const PORT_ATTEMPTS = 20;

/** The names of this computer, with any port or none. */
export const LOCAL_HOST: RegExp = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
