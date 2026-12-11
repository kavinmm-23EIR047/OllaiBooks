/** sessionStorage flag: the splash plays once per app launch, not on every page. */
export const SPLASH_SEEN_KEY = 'ollaibooks_splash_seen';
export const SPLASH_LAYERS = ['ring', 'figure', 'book', 'invoice', 'checks', 'wordmark'] as const;

/** Pages the installed app may open. Everything else (homepage, CRM…) is website-only. */
export const APP_ALLOWED_PATHS = ['/login', '/offline-pos', '/offline.html'] as const;

/**
 * Runs in <head> before the page paints. Inside the installed app
 * (Android/iOS via Capacitor, desktop via Electron, or an installed web app):
 *  - keeps the app on the login page and the billing screen only;
 *  - plays the logo splash once per launch and preloads its layers.
 */
export const splashBootScript = `(function(){try{
var w=window,c=w.Capacitor,ls=w.localStorage;
var cap=!!(c&&c.isNativePlatform&&c.isNativePlatform());
// Remember on this device that it is the mobile app, so pages served from the
// offline cache (where Capacitor may not be injected) still behave as the app.
if(cap){try{ls.setItem('ollaibooks:app-shell','1');}catch(e){}}
var shell=cap||/Ollai?BooksApp/.test(navigator.userAgent||'');
if(!shell){try{shell=ls.getItem('ollaibooks:app-shell')==='1';}catch(e){}}
var app=shell||!!w.electronAPI||(w.matchMedia&&w.matchMedia('(display-mode: standalone)').matches);
if(!app)return;
document.documentElement.classList.add('ob-app');
if(${JSON.stringify(APP_ALLOWED_PATHS)}.indexOf(location.pathname.replace(/\\/+$/,'')||'/')<0){location.replace('/offline-pos');return;}
if(sessionStorage.getItem('${SPLASH_SEEN_KEY}'))return;
document.documentElement.classList.add('ob-splash');
${JSON.stringify(SPLASH_LAYERS)}.forEach(function(n){var l=document.createElement('link');l.rel='preload';l.as='image';l.href='/splash/'+n+'.png';document.head.appendChild(l);});
}catch(e){}})();`;
