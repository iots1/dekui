/** Formatted like the rest of the project, so generated code passes the check as it is. */
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

/** The workspace these templates belong to; its Prettier settings format what is generated. */
const prettierConfig = fileURLToPath(new URL('../../../../.prettierrc.cjs', import.meta.url));

export async function formatAs(path: string, content: string): Promise<string> {
    const options = await resolveConfig(prettierConfig, { config: prettierConfig });
    return format(content, { ...options, filepath: path });
}
