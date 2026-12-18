// Tells the app when a new version is ready, and activates it on request. Used by JsAppUpdateService (C#).
//
// A published Blazor service worker installs a new version in the background, then waits until every
// tab of the app is closed. This module reports that waiting version, so the app can offer an "Update"
// button, and on request asks it to take over (service-worker.published.js handles 'SKIP_WAITING')
// and reloads the page once it does.

const CHECK_INTERVAL_MS = 60 * 60 * 1000;

let registration = null;

// Starts watching. Returns false where there is nothing to watch: no service worker support
// (e.g. a MAUI WebView) or no registration yet (a first visit, when there is no older version).
export async function watch(dotNetRef) {
  if (!('serviceWorker' in navigator)) {
    return false;
  }

  registration = await navigator.serviceWorker.getRegistration();
  if (!registration) {
    return false;
  }

  // Without a controlling worker this is the first install, not an update.
  const notify = () => {
    if (navigator.serviceWorker.controller) {
      dotNetRef.invokeMethodAsync('OnUpdateAvailable');
    }
  };

  const track = worker => {
    if (!worker) {
      return;
    }
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') {
        notify();
      }
    });
  };

  if (registration.waiting) {
    notify();
  }
  track(registration.installing);
  registration.addEventListener('updatefound', () => track(registration.installing));

  // An installed app on a phone can stay open for days: look for a new version when it comes back
  // to the foreground, at most once an hour. Offline, the check fails quietly and runs again later.
  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck >= CHECK_INTERVAL_MS) {
      lastCheck = Date.now();
      registration.update().catch(() => { });
    }
  });

  return true;
}

// Activates the waiting version and reloads the page once it controls it.
export function apply() {
  const waiting = registration && registration.waiting;
  if (!waiting) {
    location.reload();
    return;
  }

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloading) {
      reloading = true;
      location.reload();
    }
  });
  waiting.postMessage('SKIP_WAITING');
}
