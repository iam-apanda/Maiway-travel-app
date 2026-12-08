import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Secret key (sb_secret_… or the legacy service_role key). Server only: never prefix with NEXT_PUBLIC_.
const secretKey = process.env.SUPABASE_SECRET_KEY;

/** Supabase client with admin rights, for Route Handlers only. Returns null when the key is not set. */
export const createAdminClient = () =>
  secretKey
    ? createClient(supabaseUrl!, secretKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;
