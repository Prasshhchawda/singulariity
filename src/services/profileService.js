import { supabase } from "../lib/supabase";

export async function saveUserProfile(user, name) {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Verify VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local, then restart the Vite dev server.",
    );
  }
  if (!user?.id || !user.email) {
    throw new Error("A signed-in user with an email is required to save a profile.");
  }

  const cleanName = name?.trim();
  if (!cleanName) {
    throw new Error("A name is required to save a profile.");
  }

  const { error } = await supabase.from("user_profiles").upsert(
    {
      id: user.id,
      email: user.email,
      name: cleanName,
    },
    { onConflict: "id" },
  );

  if (error) throw error;
}
