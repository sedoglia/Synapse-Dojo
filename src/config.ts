import { version } from '../package.json';

// Single place to rename the game.
export const APP_NAME = 'Synapse Dojo';
export const STORAGE_KEY = 'synapse-dojo/v1';
/** Public address, printed on shared cards whichever host the game runs on. */
export const SITE_URL = 'https://synapsedojo.com';
/** Read from package.json, so it can't fall behind the published version. */
export const VERSION = version;
/** The official social profiles (defined in seoPages.ts, which the build script reads too). */
export { SOCIAL } from './seoPages';
/**
 * The tip page (Ko-fi). Linked on the website only: never in the Android app, where Google Play's payments policy does
 * not allow leading users to other payment methods. A plain link, no widget, so no third-party script or cookie.
 */
export const TIP_URL = 'https://ko-fi.com/N3B82BXOJ1';
/** Official GitHub repository URL. */
export const GITHUB_REPO = 'https://github.com/sedoglia/Synapse-Dojo';
/** Shown on the privacy page: who to write to about the game or its data. */
export const CONTACT = 'Sergio Dogliani, sedoglia@gmail.com';
/** The address part of CONTACT, for the "Send a suggestion" button in Settings. */
export const CONTACT_EMAIL = CONTACT.slice(CONTACT.lastIndexOf(' ') + 1);
/** The Android app's package; `market://` opens its page in the phone's store (Google Play, AppGallery…). */
export const ANDROID_PACKAGE = 'com.synapsedojo.app';

/** The address the app lives at, without the language of a page like "/it/" (whose <base> is the root): for links to send. */
export const appRoot = () => new URL('./', document.baseURI ?? location.href).href;
