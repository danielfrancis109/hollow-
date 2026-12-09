/**
 * Stand-in for the Lovable/Supabase client in the static SPA build.
 * Static hosting has no Supabase env vars. The real client throws as soon as
 * auth is touched, and the root route does that on startup, which replaces
 * the game with the error screen. Guest play keeps progress in localStorage.
 */

type AuthResult<T> = { data: T; error: Error | null };

const unavailable = new Error("Cloud sign-in is not available in this build.");

export const supabase = {
  auth: {
    async getUser(): Promise<AuthResult<{ user: null }>> {
      return { data: { user: null }, error: null };
    },
    async getSession(): Promise<AuthResult<{ session: null }>> {
      return { data: { session: null }, error: null };
    },
    onAuthStateChange() {
      return { data: { subscription: { unsubscribe() {} } } };
    },
    async signOut(): Promise<{ error: null }> {
      return { error: null };
    },
    async setSession(): Promise<AuthResult<{ session: null; user: null }>> {
      return { data: { session: null, user: null }, error: unavailable };
    },
  },
};
