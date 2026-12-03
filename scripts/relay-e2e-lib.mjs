export function accountOfSession({ access_token, refresh_token, expires_at, user }) {
  if (!access_token || !refresh_token || !user?.id || !user?.email) {
    throw new Error('incomplete session');
  }

  return { access_token, refresh_token, expires_at, user: { id: user.id, email: user.email } };
}

export const shareIdOf = (url) => new URL(url).hostname.split('.')[0];

export const nextHop = (from, location) => new URL(location, from).href;
