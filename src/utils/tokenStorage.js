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
