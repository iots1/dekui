export const PACKAGES_FROM_APP = '../../packages';

export const RELOAD_FOLDERS: readonly string[] = [
    'src',
    'assets',
    'data',
    'mock',
    'dist',
    `${PACKAGES_FROM_APP}/desktop-shell/dist`,
    `${PACKAGES_FROM_APP}/ui-framework/dist`,
    `${PACKAGES_FROM_APP}/ui-framework/themes`,
];

export const RELOAD_ROOT_FILES: readonly string[] = ['index.html', 'manifest.webmanifest'];

export const RELOAD_SETTLE_MS = 100;
