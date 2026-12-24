import { supabase } from "../lib/supabase";

function getSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Verify VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local, then restart the Vite dev server.",
    );
  }

  return supabase;
}

function requireUserId(userId) {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new Error("A signed-in user is required to manage conversations.");
  }
  return userId;
}

export async function loadConversations(userId) {
  const ownerId = requireUserId(userId);
  const { data, error } = await getSupabase()
    .from("conversations")
    .select("id, title, created_at, updated_at")
    .eq("user_id", ownerId)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function loadMessages(conversationId, userId) {
  const ownerId = requireUserId(userId);
  const { data, error } = await getSupabase()
    .from("messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", ownerId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data || []).map(({ role, content }) => ({
    role,
    text: content,
  }));
}

export async function createConversation(userId, title) {
  const ownerId = requireUserId(userId);
  if (typeof title !== "string" || !title.trim()) {
    throw new Error("A conversation title is required.");
  }
  const { data, error } = await getSupabase()
    .from("conversations")
    .insert({ user_id: ownerId, title: title.trim().slice(0, 80) })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function saveMessage(conversationId, userId, role, content) {
  const ownerId = requireUserId(userId);
  const client = getSupabase();
  const { error } = await client.from("messages").insert({
    conversation_id: conversationId,
    user_id: ownerId,
    role,
    content,
  });

  if (error) throw error;

  const { error: updateError } = await client
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("user_id", ownerId);

  if (updateError) throw updateError;
}

export async function renameConversation(conversationId, userId, title) {
  const ownerId = requireUserId(userId);
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("Conversation titles cannot be empty.");

  const { error } = await getSupabase()
    .from("conversations")
    .update({ title: cleanTitle.slice(0, 80) })
    .eq("id", conversationId)
    .eq("user_id", ownerId)
    .select("id")
    .single();

  if (error) throw error;
}

export async function deleteConversation(conversationId, userId) {
  const ownerId = requireUserId(userId);
  const { error } = await getSupabase()
    .from("conversations")
    .delete()
    .eq("id", conversationId)
    .eq("user_id", ownerId)
    .select("id")
    .single();

  if (error) throw error;
}
