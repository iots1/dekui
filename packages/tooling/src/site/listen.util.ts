import type { Server } from 'node:http';

export const isTaken = (error: unknown): boolean =>
    error instanceof Error && 'code' in error && error.code === 'EADDRINUSE';

/**
 * Listens to this computer only, on `port` or the first free one of the `attempts` ports from it.
 * Resolves to the port it took.
 */
export function listenOn(server: Server, port: number, attempts: number): Promise<number> {
    return new Promise((resolve, reject) => {
        let tried = port;
        const listen = (): void => {
            server.listen(tried, '127.0.0.1');
        };
        const onError = (error: Error): void => {
            if (!isTaken(error) || tried >= port + attempts - 1) {
                reject(error);
                return;
            }
            tried += 1;
            listen();
        };
        server.on('error', onError);
        server.once('listening', () => {
            server.off('error', onError);
            resolve(tried);
        });
        listen();
    });
}
