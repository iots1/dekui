export interface IManifestSummary {
    id: string | undefined;
    services: (string | undefined)[];
    routes: { name: string | undefined; path: string | undefined }[];
}
