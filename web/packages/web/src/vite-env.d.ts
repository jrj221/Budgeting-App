/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. Leave unset to run on-device (in this browser) only. */
  readonly EXPO_PUBLIC_SUPABASE_URL?: string;
  /** Public anon/publishable key — never the service_role key. */
  readonly EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
