import { ADMIN_API_PATH } from "./api";
import { supabase } from "../lib/supabase";

async function getAccessToken() {
  if (!supabase) {
    throw new Error("Supabase authentication is not configured.");
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Sign in to access the CEO dashboard.");
  return accessToken;
}

async function requestAdminApi(path, accessToken) {
  const response = await fetch(`${ADMIN_API_PATH}${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The CEO dashboard API returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(result.error || "The CEO dashboard request failed.");
  }
  return result;
}

export async function verifyAdminAccess(accessToken) {
  const result = await requestAdminApi("/access", accessToken);
  if (result.role !== "ceo") {
    throw new Error("CEO access is required.");
  }
}

export async function loadAdminCustomers() {
  const accessToken = await getAccessToken();
  const result = await requestAdminApi("/customers", accessToken);
  if (!Array.isArray(result.customers)) {
    throw new Error("The CEO dashboard returned invalid customer data.");
  }
  return result.customers;
}

export async function loadCustomerConversations(customerId) {
  const accessToken = await getAccessToken();
  const result = await requestAdminApi(
    `/customers/${encodeURIComponent(customerId)}/conversations`,
    accessToken,
  );
  if (!Array.isArray(result.conversations)) {
    throw new Error("The CEO dashboard returned invalid conversation data.");
  }
  return result.conversations;
}

export async function loadConversationMessages(customerId, conversationId) {
  const accessToken = await getAccessToken();
  const result = await requestAdminApi(
    `/customers/${encodeURIComponent(customerId)}/conversations/${encodeURIComponent(conversationId)}/messages`,
    accessToken,
  );
  if (!Array.isArray(result.messages)) {
    throw new Error("The CEO dashboard returned invalid message data.");
  }
  return result.messages;
}
