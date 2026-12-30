/** A UUID v7, which the backend's database makes: the time first, so ids sort by age. */
export function uuidv7(now: number = Date.now()): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    let time = now;
    for (let i = 5; i >= 0; i -= 1) {
        bytes[i] = time % 256;
        time = Math.floor(time / 256);
    }
    bytes[6] = ((bytes[6] ?? 0) % 16) + 0x70;
    bytes[8] = ((bytes[8] ?? 0) % 64) + 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
