/**
 * Session persistence.
 * - "Keep me signed in" → localStorage (survives browser restarts, shared across tabs)
 * - otherwise          → sessionStorage (survives refresh, cleared when the tab closes)
 * The token is never logged. Note: any Web Storage is readable by scripts on the page,
 * so the app keeps no third-party scripts and the token expires server-side after 1h.
 */
const KEY = 'crowdwatch.session';

const stores = () => [window.sessionStorage, window.localStorage];

export const tokenStorage = {
  KEY,
  get() {
    for (const store of stores()) {
      const token = store.getItem(KEY);
      if (token) return token;
    }
    return null;
  },
  set(token, persist) {
    this.clear();
    (persist ? window.localStorage : window.sessionStorage).setItem(KEY, token);
  },
  clear() {
    stores().forEach((store) => store.removeItem(KEY));
  },
};
