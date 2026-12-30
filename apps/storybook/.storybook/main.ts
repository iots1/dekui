import { defineMain, type StorybookConfig } from '@storybook/html-vite/node';

const config: StorybookConfig = defineMain({
    framework: '@storybook/html-vite',
    stories: ['../src/**/*.stories.ts'],
    addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
    core: { disableTelemetry: true },
    viteFinal: (vite) => ({
        ...vite,
        // The icon sprite is used as <use href="icons.svg#name">, which a data: URL cannot be.
        build: { ...vite.build, assetsInlineLimit: 0 },
    }),
});

export default config;
