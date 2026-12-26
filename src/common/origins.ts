export function parseOrigins(value: string) {
    return value.split(',').map((origin) => origin.trim()).filter(Boolean);
};

// A request without an Origin header does not come from a browser page, so it cannot ride a victim's cookie.
// Any Origin that is present (including the literal string 'null') must be in the allowed list.
export function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]) {
    return origin === undefined || allowedOrigins.includes(origin);
};