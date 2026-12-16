// Set NEXT_PUBLIC_REGISTRATION_URL when the portal is ready.
const REGISTRATION_URL_FALLBACK = "";
const configured = (import.meta.env.NEXT_PUBLIC_REGISTRATION_URL ?? REGISTRATION_URL_FALLBACK).trim();
export const registrationUrl = /^https?:\/\//i.test(configured) ? configured : "";
