/** sessionStorage flag: the splash plays once per app launch, not on every page. */
export const SPLASH_SEEN_KEY = 'olaibooks_splash_seen';
export const SPLASH_LAYERS = ['ring', 'figure', 'book', 'invoice', 'checks', 'wordmark'] as const;
/** Longest the splash waits for its images before playing anyway. */
export const SPLASH_MAX_WAIT_MS = 1500;
/** Length of the intro animation once it starts playing (see .ob-* in globals.css). */
export const SPLASH_PLAY_MS = 3300;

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
if(cap){try{ls.setItem('olaibooks:app-shell','1');}catch(e){}}
var shell=cap||/O[ol]?laiBooksApp/.test(navigator.userAgent||'');
if(!shell){try{shell=ls.getItem('olaibooks:app-shell')==='1'||ls.getItem('ollaibooks:app-shell')==='1';}catch(e){}}
var app=shell||!!w.electronAPI||(w.matchMedia&&w.matchMedia('(display-mode: standalone)').matches);
if(!app)return;
document.documentElement.classList.add('ob-app');
if(${JSON.stringify(APP_ALLOWED_PATHS)}.indexOf(location.pathname.replace(/\\/+$/,'')||'/')<0){location.replace('/offline-pos');return;}
if(sessionStorage.getItem('${SPLASH_SEEN_KEY}'))return;
document.documentElement.classList.add('ob-splash');
// Start the animation only once every layer is downloaded and decoded (max ${SPLASH_MAX_WAIT_MS}ms),
// so it never plays half-loaded or stutters while images arrive.
var root=document.documentElement,started=false;
var play=function(){if(started)return;started=true;w.__obSplashStart=performance.now();root.classList.add('ob-splash-play');try{w.dispatchEvent(new Event('ob-splash-play'));}catch(e){}};
var ready=${JSON.stringify(SPLASH_LAYERS)}.map(function(n){var i=new Image();i.decoding='async';i.src='/splash/'+n+'.png';
return i.decode?i.decode().catch(function(){}):new Promise(function(r){i.onload=i.onerror=r;});});
Promise.all(ready).then(function(){requestAnimationFrame(function(){requestAnimationFrame(play);});});
setTimeout(play,${SPLASH_MAX_WAIT_MS});
}catch(e){}})();`;
