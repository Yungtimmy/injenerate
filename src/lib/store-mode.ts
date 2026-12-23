export type StoreMode = "supabase" | "postgres" | "off";

export function supabaseUrl(): string | null {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim() || null;
}

export function supabasePublishableKey(): string | null {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    null
  );
}

export function supabaseSecretKey(): string | null {
  return process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
}

export function localDatabaseUrl(): string | null {
  return process.env.DATABASE_URL?.trim() || null;
}

export function supabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabasePublishableKey() && supabaseSecretKey());
}

export function storeMode(): StoreMode {
  if (supabaseConfigured()) return "supabase";
  if (localDatabaseUrl()) return "postgres";
  return "off";
}

export function kitchenAuthMode(): "supabase" | "local" | "off" {
  if (supabaseConfigured()) return "supabase";
  if (localDatabaseUrl() && process.env.KITCHEN_LOCAL_EMAIL && process.env.KITCHEN_LOCAL_PASSWORD) {
    return "local";
  }
  return "off";
}
