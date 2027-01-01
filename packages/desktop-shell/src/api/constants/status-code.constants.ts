/** `status.code` is the HTTP status × this, plus a serial. */
export const CODE_SPAN = 1000;
/** The status of a server that does not know who asks: nobody is signed in, or no longer. */
export const HTTP_UNAUTHORIZED = 401;
/** The status of a server that knows who asks, and does not let them. */
export const HTTP_FORBIDDEN = 403;
