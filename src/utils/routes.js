export function postLoginPath(state) {
  const from = state?.from;
  return from?.pathname && from.pathname !== '/login' ? `${from.pathname}${from.search ?? ''}` : '/overview';
}
