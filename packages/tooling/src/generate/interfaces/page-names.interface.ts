/** Every spelling of the page's name that the templates use. */
export interface IPageNames {
    /** The folder of the bounded context, such as 'guest-bc'. */
    context: string;
    module: string;
    page: string;
    /** 'index' for the first page of a module, the page's name for the others. */
    viewName: string;
    record: string;
    /** Quoted, ready to stand in the code. */
    title: string;
    Page: string;
    Record: string;
    serviceKey: string;
    route: string;
    /** The module's table of routes, and this page's place in it. */
    routes: string;
    routeKey: string;
    /** The module's table of permissions, and what the server calls the right to open this page. */
    permissions: string;
    permission: string;
}
