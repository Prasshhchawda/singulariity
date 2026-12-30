const API_ORIGIN = import.meta.env.DEV
  ? ""
  : import.meta.env.VITE_API_URL.replace(/\/+$/, "");

export const AGENT_API_PATH = `${API_ORIGIN}/api/agent`;
export const CHAT_API_PATH = `${API_ORIGIN}/chat`;
export const USAGE_API_PATH = `${API_ORIGIN}/api/usage`;
export const ADMIN_API_PATH = `${API_ORIGIN}/api/admin`;
export const SKILLS_API_PATH = `${API_ORIGIN}/skills`;
