import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// --- KONFIGURACJA SUPABASE ---
// Dane pochodzą z pliku .env.local. Klucz "anon" jest publiczny, dostępu do danych pilnują
// polityki RLS i serwer.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Wersja demo działa bez Supabase i bez serwera (patrz src/demo). */
export const IS_DEMO = import.meta.env.VITE_DEMO === 'true';
export const SUPABASE_CONFIGURED = IS_DEMO || !!(supabaseUrl && supabaseAnonKey);

// createClient rzuca wyjątek przy pustym adresie, a wtedy zamiast instrukcji konfiguracji
// użytkownik widziałby pustą stronę. Stąd adres zastępczy, z którym aplikacja się nie łączy.
export let supabase: SupabaseClient = createClient(supabaseUrl || 'http://localhost', supabaseAnonKey || 'brak-klucza');

export const setSupabaseClient = (client: SupabaseClient) => {
  supabase = client;
};
