export interface IHookInput {
    cwd: string;
    session_id: string;
    /** The file a Write or an Edit touched. */
    file_path: string | null;
    /** True when this stop follows one that a hook has already blocked. */
    stop_hook_active: boolean;
}
