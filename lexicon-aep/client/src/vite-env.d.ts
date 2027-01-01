/// <reference types="vite/client" />

declare const __BUILD_TIME__: string;

/** The cookie banner, client/public/consent.js */
interface Window {
  bmConsent?: { open: () => void; get: () => { analytics: boolean; time: string; lang: string } | null };
}
