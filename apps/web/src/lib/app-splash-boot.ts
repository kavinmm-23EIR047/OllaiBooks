/** sessionStorage flag: the splash plays once per app launch, not on every page. */
export const SPLASH_SEEN_KEY = 'ollaibooks_splash_seen';
export const SPLASH_LAYERS = ['ring', 'figure', 'book', 'invoice', 'checks', 'wordmark'] as const;

/**
 * Runs in <head> before the page paints. Turns the splash on only inside the
 * installed app (Android/iOS via Capacitor, desktop via Electron, or an
 * installed web app), once per launch, and preloads the animation layers.
 */
export const splashBootScript = `(function(){try{
var w=window,c=w.Capacitor;
var app=(c&&c.isNativePlatform&&c.isNativePlatform())||!!w.electronAPI||(w.matchMedia&&w.matchMedia('(display-mode: standalone)').matches);
if(!app||sessionStorage.getItem('${SPLASH_SEEN_KEY}'))return;
document.documentElement.classList.add('ob-splash');
${JSON.stringify(SPLASH_LAYERS)}.forEach(function(n){var l=document.createElement('link');l.rel='preload';l.as='image';l.href='/splash/'+n+'.png';document.head.appendChild(l);});
}catch(e){}})();`;
