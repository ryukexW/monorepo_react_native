import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import {
  createSupabaseClient,
  type TypedSupabaseClient,
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
  type UserStatus,
} from "@voir-ensemble/shared";

// ---------------------------------------------------------------------------
// Secure storage adapter for Supabase auth tokens
// ---------------------------------------------------------------------------

const TOKEN_KEY = "voir_ensemble_auth_token";

async function persistSession(session: Session | null): Promise<void> {
  if (session) {
    await SecureStore.setItemAsync(TOKEN_KEY, JSON.stringify(session));
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

async function restoreSession(): Promise<Session | null> {
  try {
    const raw = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Singleton Supabase client
// ---------------------------------------------------------------------------

let _client: TypedSupabaseClient | null = null;

function getClient(): TypedSupabaseClient {
  if (!_client) {
    _client = createSupabaseClient();
  }
  return _client;
}

/** Expose the shared Supabase client for other hooks. */
export function useSupabaseClient(): TypedSupabaseClient {
  return getClient();
}

// ---------------------------------------------------------------------------
// Hook return type
// ---------------------------------------------------------------------------

export interface UseAuthReturn {
  /** The currently authenticated Supabase Auth user, or null. */
  user: User | null;
  /** The current session, or null. */
  session: Session | null;
  /** True while the initial session is being restored. */
  isLoading: boolean;
  /** True when the user account exists but is pending admin verification. */
  isPending: boolean;
  /** Last auth error, if any. */
  error: string | null;

  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput & { role: "malvoyant" | "benevole" }) => Promise<void>;
  signOut: () => Promise<void>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAuth(): UseAuthReturn {
  const client = getClient();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  // -- Check pending status -------------------------------------------------

  const checkPendingStatus = useCallback(
    async (userId: string) => {
      try {
        const { data } = await client
          .from("users")
          .select("status")
          .eq("id", userId)
          .single();

        if (mountedRef.current && data) {
          setIsPending((data.status as UserStatus) === "pending");
        }
      } catch {
        // Non-critical; default to not pending
      }
    },
    [client],
  );

  // -- Restore session on mount ---------------------------------------------

  useEffect(() => {
    mountedRef.current = true;

    const init = async () => {
      try {
        // Try restoring from secure store first
        const stored = await restoreSession();
        if (stored) {
          const { data, error: refreshError } =
            await client.auth.setSession(stored);
          if (!refreshError && data.session) {
            setSession(data.session);
            setUser(data.session.user);
            await checkPendingStatus(data.session.user.id);
          }
        } else {
          // Check if Supabase already has a session
          const {
            data: { session: existing },
          } = await client.auth.getSession();
          if (existing) {
            setSession(existing);
            setUser(existing.user);
            await persistSession(existing);
            await checkPendingStatus(existing.user.id);
          }
        }
      } catch {
        // No session available
      } finally {
        if (mountedRef.current) setIsLoading(false);
      }
    };

    init();

    // -- Listen for auth state changes --------------------------------------

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(
      async (event: AuthChangeEvent, newSession: Session | null) => {
        if (!mountedRef.current) return;

        setSession(newSession);
        setUser(newSession?.user ?? null);
        await persistSession(newSession);

        if (newSession?.user) {
          await checkPendingStatus(newSession.user.id);
        } else {
          setIsPending(false);
        }
      },
    );

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [client, checkPendingStatus]);

  // -- Sign in with email + password ----------------------------------------

  const signIn = useCallback(
    async (input: LoginInput) => {
      setError(null);

      const validation = loginSchema.safeParse(input);
      if (!validation.success) {
        setError(validation.error.errors[0]?.message ?? "Donnees invalides");
        return;
      }

      const { error: authError } = await client.auth.signInWithPassword({
        email: validation.data.email,
        password: validation.data.password,
      });

      if (authError) {
        setError(authError.message);
      }
    },
    [client],
  );

  // -- Sign up with email + password ----------------------------------------

  const signUp = useCallback(
    async (input: RegisterInput & { role: "malvoyant" | "benevole" }) => {
      setError(null);

      const validation = registerSchema.safeParse(input);
      if (!validation.success) {
        setError(validation.error.errors[0]?.message ?? "Donnees invalides");
        return;
      }

      const { data: authData, error: authError } = await client.auth.signUp({
        email: validation.data.email,
        password: validation.data.password,
        options: {
          data: {
            name: validation.data.name,
            pronouns: validation.data.pronouns ?? null,
            role: input.role,
          },
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      // Insert into our users table (trigger may also handle this)
      if (authData.user) {
        const { error: insertError } = await client.from("users").upsert({
          id: authData.user.id,
          email: validation.data.email,
          role: input.role,
          status: "pending" as UserStatus,
        });

        if (insertError) {
          setError(insertError.message);
        }
      }
    },
    [client],
  );

  // -- Sign out -------------------------------------------------------------

  const signOut = useCallback(async () => {
    setError(null);
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
    }
    await persistSession(null);
    setUser(null);
    setSession(null);
    setIsPending(false);
  }, [client]);

  return {
    user,
    session,
    isLoading,
    isPending,
    error,
    signIn,
    signUp,
    signOut,
  };
}
