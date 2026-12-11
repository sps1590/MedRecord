import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cacheLife, io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/** The Supabase client for Server Components, Server Actions and Route Handlers. */
export async function createClient(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies();
  // Supabase reads the clock (session expiry) after the cookies. With Partial Prefetching the
  // cookies can resolve during a runtime prerender, so keep everything after this at request time.
  await io();
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy refreshes sessions instead.
        }
      },
    },
  });
}

export interface CurrentUser {
  id: string;
  email: string | null;
}

/**
 * The signed-in user (verified JWT claims), or null.
 * A private cache (never stored on the server across requests) so the shared layout can start it
 * outside a Suspense boundary; the browser may reuse it for 5 minutes, keyed by the session cookies.
 * Data queries do not rely on it for access: the database checks the real session on every call.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  "use cache: private";
  cacheLife({ stale: 300 });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: data.claims.sub, email };
}
