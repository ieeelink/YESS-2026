export const REGISTRATION_URL = "https://events.yess.ieee-link.org";

export function isValidRegistrationUrl(value: string): boolean {
  if (!/^https:\/\/[^/\\\s?#]+/i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const configured = typeof import.meta.env === "undefined"
  ? ""
  : (import.meta.env.NEXT_PUBLIC_REGISTRATION_URL ?? "").trim();
export const registrationUrl = isValidRegistrationUrl(configured) ? configured : REGISTRATION_URL;
