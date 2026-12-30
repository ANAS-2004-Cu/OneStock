/**
 * Public settings of the app, in one place. See docs/DEVELOPER-GUIDE.md.
 * Nothing here is secret: all of it ships inside the app. Secrets belong to the server.
 */
export const SUPPORT_PHONE = '+201032672532';
export const SUPPORT_EMAIL = 'anslahga2@gmail.com';

/** The Cloudflare Worker in ./server. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://onestock-api.onestock.workers.dev').replace(/\/$/, '');

/** Image hosting (imgbb.com). */
export const IMGBB_API_KEY = process.env.EXPO_PUBLIC_IMGBB_API_KEY || '5f368fdc294d3cd3ddc0b0e9297a10fb';

/** The public website, used in shared product links. */
export const SITE_URL = 'https://onestock-store--anous.expo.app';
