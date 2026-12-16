/** Where to send a user after sign-in: the page they were bounced from, else Overview. */
export function postLoginPath(state) {
  const from = state?.from;
  return from?.pathname && from.pathname !== '/login' ? `${from.pathname}${from.search ?? ''}` : '/overview';
}
