import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import "./App.css";
import MoonLaptop from "./MoonLaptop";
import PartnerPage from "./PartnerPage";
import AdminDashboard from "./pages/AdminDashboard";
import LoginPage from "./pages/Login";
import SignupPage from "./pages/Signup";
import { supabase } from "./lib/supabase";
import SkillMenu from "./SkillMenu";
import UsageBar from "./UsageBar";
import { verifyAdminAccess } from "./services/adminService";
import {
  AGENT_API_PATH,
  CHAT_API_PATH,
} from "./services/api";
import {
  createConversation,
  deleteConversation,
  loadConversations,
  loadMessages,
  renameConversation,
  saveMessage,
} from "./services/chatService";
import {
  createLocalConversationTitle,
  normalizeGeneratedTitle,
} from "./services/chatTitle";

const agents = [
  {
    number: "01",
    name: "Product management",
    detail: "Keep priorities, roadmaps, and product work moving.",
  },
  {
    number: "02",
    name: "Project manager",
    detail: "Plan project milestones, coordinate teams, and keep delivery on track.",
  },
  {
    number: "03",
    name: "Business operations",
    detail: "Reduce repetitive work and keep processes organized.",
  },
  {
    number: "04",
    name: "Logistics",
    detail: "Bring clarity to fulfilment, movement, and coordination.",
  },
  {
    number: "05",
    name: "Inventory",
    detail: "Track stock and make inventory workflows easier to manage.",
  },
  {
    number: "06",
    name: "Workflow automation",
    detail: "Connect recurring tasks into smoother workflows.",
  },
  {
    number: "07",
    name: "Business insights",
    detail: "Turn operational activity into clearer next steps.",
  },
  {
    number: "08",
    name: "Category manager",
    detail: "Manage categories, assortment, and product positioning.",
  },
];

const ACTIVE_AGENT = "Project manager";
const conversationDateGroups = [
  "Today",
  "Yesterday",
  "Previous 7 days",
  "Older",
];

function getConversationDateGroup(conversation, now = new Date()) {
  const updatedAt = new Date(
    conversation.updated_at || conversation.created_at || 0,
  );
  if (Number.isNaN(updatedAt.getTime())) return "Older";

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const updatedDay = new Date(
    updatedAt.getFullYear(),
    updatedAt.getMonth(),
    updatedAt.getDate(),
  );
  const daysAgo = Math.round((today.getTime() - updatedDay.getTime()) / 86400000);

  if (daysAgo <= 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  if (daysAgo <= 7) return "Previous 7 days";
  return "Older";
}

function groupConversationsByDate(conversations) {
  const groups = new Map(conversationDateGroups.map((label) => [label, []]));

  conversations.forEach((conversation) => {
    groups.get(getConversationDateGroup(conversation)).push(conversation);
  });

  return groups;
}

function getGuestRequestHistory(history) {
  let startIndex = history.length;
  let characterCount = 0;

  while (startIndex > 0 && history.length - startIndex < 20) {
    const nextLength = history[startIndex - 1].text.length;
    if (characterCount + nextLength > 40000) break;
    characterCount += nextLength;
    startIndex -= 1;
  }

  return history.slice(startIndex);
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M10 5l5 5-5 5" />
    </svg>
  );
}

function TeamChatPage({
  onHome,
  onSignUp,
  onLogin,
  selectedAgent,
}) {
  const [message, setMessage] = useState("");
  const [skill, setSkill] = useState("");
  const [connected, setConnected] = useState(false);
  const [accessToken, setAccessToken] = useState(null);
  const [usage, setUsageState] = useState(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [renamingConversationId, setRenamingConversationId] = useState(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [managingConversationId, setManagingConversationId] = useState(null);
  const chatLoadId = useRef(0);
  const sendInProgress = useRef(false);
  const usageUserId = useRef(null);
  const chatMessagesRef = useRef(null);
  const messageInputRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const updateUsage = useCallback((nextUsage) => {
    if (!nextUsage) {
      setUsageState(null);
      return;
    }
    setUsageState((current) =>
      current && current.used > nextUsage.used ? current : nextUsage,
    );
  }, []);

  const scrollMessagesToBottom = useCallback((behavior = "smooth") => {
    const messagesElement = chatMessagesRef.current;
    if (messagesElement) {
      messagesElement.scrollTo({
        top: messagesElement.scrollHeight,
        behavior,
      });
    }
  }, []);

  useEffect(() => {
    if (shouldAutoScrollRef.current) scrollMessagesToBottom();
  }, [messages, scrollMessagesToBottom]);

  function handleMessagesScroll() {
    const messagesElement = chatMessagesRef.current;
    if (!messagesElement) return;

    shouldAutoScrollRef.current =
      messagesElement.scrollHeight -
        messagesElement.scrollTop -
        messagesElement.clientHeight <
      120;
  }

  const filteredConversations = conversations.filter((conversation) =>
    (conversation.title || "")
      .toLocaleLowerCase()
      .includes(searchQuery.trim().toLocaleLowerCase()),
  );
  const conversationGroups = groupConversationsByDate(filteredConversations);
  const accountName =
    currentUser?.user_metadata?.name ||
    currentUser?.user_metadata?.full_name ||
    currentUser?.email?.split("@")[0] ||
    "Guest";
  const accountEmail = currentUser?.email || "Signed-in account";

  useEffect(() => {
    if (!supabase) return undefined;

    let active = true;
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (active) {
          setConnected(Boolean(session));
          setAccessToken(session?.access_token || null);
          setCurrentUserId(session?.user?.id || null);
          setCurrentUser(session?.user || null);
          setAuthReady(true);
          if (usageUserId.current !== (session?.user?.id || null)) {
            usageUserId.current = session?.user?.id || null;
            setUsageState(null);
          }

          if (!session) {
            chatLoadId.current += 1;
            setMessages([]);
            setConversations([]);
            setActiveConversationId(null);
            setIsLoadingChats(false);
            setCurrentUser(null);
          }
        }
      },
    );

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setConnected(Boolean(data.session));
      setAccessToken(data.session?.access_token || null);
      setCurrentUserId(data.session?.user?.id || null);
      setCurrentUser(data.session?.user || null);
      usageUserId.current = data.session?.user?.id || null;
      setAuthReady(true);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!connected || !currentUserId) return undefined;

    let active = true;
    const requestId = ++chatLoadId.current;

    async function fetchChats() {
      setIsLoadingChats(true);
      shouldAutoScrollRef.current = true;
      setMessages([]);
      setConversations([]);
      setActiveConversationId(null);
      setError("");

      try {
        const chats = await loadConversations(currentUserId);
        if (!active || requestId !== chatLoadId.current) return;

        setConversations(chats);

        if (chats.length) {
          const latest = chats[0];
          const chatMessages = await loadMessages(latest.id, currentUserId);
          if (!active || requestId !== chatLoadId.current) return;

          setActiveConversationId(latest.id);
          setMessages(chatMessages);
        }
      } catch (loadError) {
        if (active && requestId === chatLoadId.current) {
          setError(loadError.message);
        }
      } finally {
        if (active && requestId === chatLoadId.current) {
          setIsLoadingChats(false);
        }
      }
    }

    fetchChats();

    return () => {
      active = false;
    };
  }, [connected, currentUserId]);

  function startNewChat() {
    if (sendInProgress.current || isLoadingChats) return;

    chatLoadId.current += 1;
    shouldAutoScrollRef.current = true;
    setActiveConversationId(null);
    setMessages([]);
    setMessage("");
    setError("");
    setRenamingConversationId(null);
    setIsSidebarOpen(false);
  }

  async function openConversation(chat) {
    if (
      sendInProgress.current ||
      isLoadingChats ||
      !currentUserId ||
      chat.id === activeConversationId
    ) {
      return;
    }

    const requestId = ++chatLoadId.current;
    shouldAutoScrollRef.current = true;
    setActiveConversationId(chat.id);
    setMessages([]);
    setError("");
    setIsLoadingChats(true);
    setIsSidebarOpen(false);

    try {
      const chatMessages = await loadMessages(chat.id, currentUserId);
      if (requestId === chatLoadId.current) setMessages(chatMessages);
    } catch (loadError) {
      if (requestId === chatLoadId.current) setError(loadError.message);
    } finally {
      if (requestId === chatLoadId.current) setIsLoadingChats(false);
    }
  }

  async function requestConversationTitle(firstMessage, accessToken) {
    const response = await fetch(
      AGENT_API_PATH,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ titlePrompt: firstMessage }),
      },
    );

    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("The title service returned an invalid response.");
    }

    if (!response.ok) {
      updateUsage(result.usage);
      throw new Error(result.error || "Could not generate a conversation title.");
    }

    updateUsage(result.usage);
    const title = normalizeGeneratedTitle(result.title);
    if (!title) throw new Error("The title service returned an unsuitable title.");
    return title;
  }

  function beginRename(chat) {
    if (sendInProgress.current || isLoadingChats || managingConversationId) return;
    setRenamingConversationId(chat.id);
    setRenameTitle(chat.title || "");
    setError("");
  }

  async function saveConversationRename(event, chat) {
    event.preventDefault();
    const title = renameTitle.trim().slice(0, 80);
    if (!title) {
      setError("Enter a title for this conversation.");
      return;
    }
    if (
      !currentUserId ||
      managingConversationId ||
      sendInProgress.current ||
      isLoadingChats
    ) {
      return;
    }

    setManagingConversationId(chat.id);
    setError("");
    try {
      await renameConversation(chat.id, currentUserId, title);
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === chat.id ? { ...conversation, title } : conversation,
        ),
      );
      setRenamingConversationId(null);
    } catch (renameError) {
      setError(renameError.message);
    } finally {
      setManagingConversationId(null);
    }
  }

  async function removeConversation(chat) {
    if (
      !currentUserId ||
      managingConversationId ||
      isLoadingChats ||
      sendInProgress.current
    ) {
      return;
    }
    const confirmed = window.confirm(
      `Delete "${chat.title}" and its messages? This cannot be undone.`,
    );
    if (!confirmed) return;

    setManagingConversationId(chat.id);
    setError("");
    try {
      await deleteConversation(chat.id, currentUserId);
      setConversations((current) =>
        current.filter((conversation) => conversation.id !== chat.id),
      );
      if (activeConversationId === chat.id) {
        chatLoadId.current += 1;
        setActiveConversationId(null);
        setMessages([]);
      }
      if (renamingConversationId === chat.id) {
        setRenamingConversationId(null);
      }
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setManagingConversationId(null);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const prompt = message.trim();
    if (!prompt || sendInProgress.current || isLoadingChats) return;
    if (!connected) {
      setError("Sign in to use the AI team.");
      return;
    }

    sendInProgress.current = true;
    shouldAutoScrollRef.current = true;
    const history = [...messages, { role: "user", text: prompt }].map(
      ({ role, text }) => ({ role, text }),
    );
    setMessages((current) => [
      ...current,
      { role: "user", text: prompt },
      { role: "assistant", text: "" },
    ]);
    setMessage("");
    setIsSending(true);
    setError("");
    requestAnimationFrame(() => messageInputRef.current?.focus());

    try {
      let session = null;
      if (supabase) {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        session = data.session;
      }

      const userId = session?.user.id || null;
      let conversationId = session ? activeConversationId : null;
      let generatedTitlePromise = null;
      let fallbackTitle = "";

      if (session && !conversationId) {
        fallbackTitle = createLocalConversationTitle(prompt);
        conversationId = await createConversation(userId, fallbackTitle);
        const now = new Date().toISOString();
        setActiveConversationId(conversationId);
        setConversations((current) => [
          {
            id: conversationId,
            title: fallbackTitle,
            created_at: now,
            updated_at: now,
          },
          ...current,
        ]);
        generatedTitlePromise = requestConversationTitle(
          prompt,
          session.access_token,
        ).catch((titleError) => {
          console.warn(
            "Conversation title generation failed; keeping the local title.",
            titleError,
          );
          return null;
        });
      }

      if (session && conversationId) {
        await saveMessage(conversationId, userId, "user", prompt);
      }

      const headers = { "Content-Type": "application/json" };
      if (session) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
      const requestHistory = session ? history : getGuestRequestHistory(history);

      const response = await fetch(
        CHAT_API_PATH,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: prompt,
            previousId: activeConversationId,
            skill,
            history: requestHistory,
          }),
        },
      );

      if (!response.ok) {
        const responseText = await response.text();
        let result;
        try {
          result = responseText ? JSON.parse(responseText) : {};
        } catch {
          throw new Error("The AI service returned an invalid response.");
        }
        updateUsage(result.usage);
        const errorMessage = [result.error, result.details]
          .filter(Boolean)
          .join(": ");
        throw new Error(errorMessage || "The AI could not answer right now.");
      }

      if (!response.body) {
        throw new Error("The AI service did not return a readable stream.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      let reply = "";

      function appendEvent(event) {
        const eventName = event
          .split(/\r?\n/)
          .find((line) => line.startsWith("event:"))
          ?.slice(6)
          .trim();
        const eventData = event
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");
        if (!eventData || eventData === "[DONE]") return;

        let chunk;
        try {
          chunk = JSON.parse(eventData);
        } catch {
          throw new Error("The AI service returned an invalid stream.");
        }

        if (chunk?.error) {
          throw new Error(
            typeof chunk.error === "string"
              ? chunk.error
              : chunk.error.message || "The AI stream failed. Please retry.",
          );
        }

        if (eventName === "usage") {
          updateUsage(chunk?.usage);
          return;
        }

        if (eventName === "metadata" || eventName === "result") return;

        const text = chunk?.candidates?.[0]?.content?.parts
          ?.map((part) => part.text)
          .filter(Boolean)
          .join("");
        if (text) {
          reply += text;
          setMessages((current) =>
            current.map((entry, index) =>
              index === current.length - 1
                ? { ...entry, text: entry.text + text }
                : entry,
            ),
          );
        }
      }

      while (true) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        const events = pending.split(/\r?\n\r?\n/);
        pending = events.pop() || "";
        events.forEach(appendEvent);
        if (done) {
          if (pending.trim()) appendEvent(pending);
          break;
        }
      }

      if (!reply) {
        throw new Error("The AI returned an empty reply.");
      }

      if (session && conversationId) {
        await saveMessage(conversationId, userId, "assistant", reply);
        const updatedAt = new Date().toISOString();
        setConversations((current) =>
          current
            .map((conversation) =>
              conversation.id === conversationId
                ? { ...conversation, updated_at: updatedAt }
                : conversation,
            )
            .sort((left, right) =>
              right.updated_at.localeCompare(left.updated_at),
            ),
        );

        if (generatedTitlePromise) {
          const generatedTitle = await generatedTitlePromise;
          if (generatedTitle && generatedTitle !== fallbackTitle) {
            await renameConversation(conversationId, userId, generatedTitle);
            setConversations((current) =>
              current.map((conversation) =>
                conversation.id === conversationId
                  ? { ...conversation, title: generatedTitle }
                  : conversation,
              ),
            );
          }
        }
      }
    } catch (requestError) {
      setMessages((current) => {
        const last = current[current.length - 1];
        return last?.role === "assistant" && !last.text
          ? current.slice(0, -1)
          : current;
      });
      setError(requestError.message);
    } finally {
      sendInProgress.current = false;
      setIsSending(false);
    }
  }

  return (
    <main className="team-chat-page">
      <aside
        className={`chat-sidebar ${isSidebarOpen ? "open" : ""}`}
        aria-label="Chat history"
      >
        <div className="chat-sidebar-top">
          <button className="chat-sidebar-brand" type="button" onClick={onHome}>
            <span className="chat-sidebar-brand-mark" aria-hidden="true">S</span>
            <span>Singularity</span>
          </button>
          <button
            className="new-chat-button"
            type="button"
            onClick={startNewChat}
            disabled={isSending || isLoadingChats}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 4v12M4 10h12" />
            </svg>
            <span>New chat</span>
          </button>
          <label className="chat-search">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.75" cy="8.75" r="5.75" />
              <path d="m13 13 4 4" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
              disabled={!connected}
            />
          </label>
        </div>

        <nav className="chat-sidebar-conversations" aria-label="Recent conversations">
          {!connected ? (
            <p className="chat-sidebar-message">
              Guest chats are temporary and are not saved.
            </p>
          ) : isLoadingChats ? (
            <p className="chat-sidebar-message" role="status">
              Loading conversations...
            </p>
          ) : conversations.length === 0 ? (
            error ? (
              <p className="chat-sidebar-error" role="alert">
                Could not load conversations. See the chat area for details.
              </p>
            ) : (
              <p className="chat-sidebar-message">
                Your conversations will appear here.
              </p>
            )
          ) : filteredConversations.length === 0 ? (
            <p className="chat-sidebar-message">No matching conversations.</p>
          ) : (
            conversationDateGroups.map((groupName) => {
              const chats = conversationGroups.get(groupName);
              if (!chats?.length) return null;

              return (
                <section className="chat-history-group" key={groupName}>
                  <h2>{groupName}</h2>
                  {chats.map((chat) => (
                    <div
                      className={`chat-history-row ${
                        activeConversationId === chat.id ? "active" : ""
                      }`}
                      key={chat.id}
                    >
                      {renamingConversationId === chat.id ? (
                        <form
                          className="conversation-rename-form"
                          onSubmit={(event) => saveConversationRename(event, chat)}
                        >
                          <input
                            autoFocus
                            maxLength={80}
                            value={renameTitle}
                            onChange={(event) => setRenameTitle(event.target.value)}
                            aria-label="Conversation title"
                            disabled={
                              managingConversationId === chat.id ||
                              isLoadingChats ||
                              isSending
                            }
                          />
                          <div>
                            <button
                              type="submit"
                              disabled={
                                managingConversationId === chat.id ||
                                isLoadingChats ||
                                isSending
                              }
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingConversationId(null)}
                              disabled={
                                managingConversationId === chat.id ||
                                isLoadingChats ||
                                isSending
                              }
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <button
                            className="chat-history-item"
                            type="button"
                            onClick={() => openConversation(chat)}
                            disabled={
                              isSending ||
                              isLoadingChats ||
                              Boolean(managingConversationId)
                            }
                            aria-current={
                              activeConversationId === chat.id ? "page" : undefined
                            }
                          >
                            {chat.title || "Untitled conversation"}
                          </button>
                          <details className="chat-history-menu">
                            <summary aria-label={`Options for ${chat.title || "conversation"}`}>
                              <svg viewBox="0 0 20 20" aria-hidden="true">
                                <circle cx="4" cy="10" r="1" />
                                <circle cx="10" cy="10" r="1" />
                                <circle cx="16" cy="10" r="1" />
                              </svg>
                            </summary>
                            <div className="chat-history-menu-items">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  beginRename(chat);
                                }}
                                disabled={
                                  isSending ||
                                  isLoadingChats ||
                                  Boolean(managingConversationId)
                                }
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  removeConversation(chat);
                                }}
                                disabled={
                                  isSending ||
                                  isLoadingChats ||
                                  Boolean(managingConversationId)
                                }
                              >
                                Delete
                              </button>
                            </div>
                          </details>
                        </>
                      )}
                    </div>
                  ))}
                </section>
              );
            })
          )}
        </nav>

        <div className="chat-sidebar-account">
          <span className="chat-account-avatar" aria-hidden="true">
            {accountName.charAt(0).toLocaleUpperCase()}
          </span>
          <span className="chat-account-details">
            <strong>{accountName}</strong>
            <span>{connected ? accountEmail : "Guest chat"}</span>
            {!connected && (
              <span className="chat-account-actions">
                <button type="button" onClick={onLogin}>Log in</button>
                <button type="button" onClick={onSignUp}>Create account</button>
              </span>
            )}
          </span>
        </div>
      </aside>

      {isSidebarOpen && (
        <button
          className="chat-sidebar-backdrop"
          type="button"
          aria-label="Close chat history"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <section className="team-chat-column">
        <header className="team-chat-header">
          <button
            className="chat-sidebar-toggle"
            type="button"
            aria-label={isSidebarOpen ? "Close chat history" : "Open chat history"}
            aria-expanded={isSidebarOpen}
            onClick={() => setIsSidebarOpen((open) => !open)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 5h14M3 10h14M3 15h14" />
            </svg>
          </button>
          <button className="back-link" type="button" onClick={onHome}>
            <span aria-hidden="true">←</span> Back to home
          </button>
        </header>

        {!authReady ? (
          <div className="team-onboarding" role="status">Connecting...</div>
        ) : (
          <section className="team-chat-workspace">
            {selectedAgent && (
              <p className="team-chat-context">You selected {selectedAgent.name}.</p>
            )}
            {connected && accessToken && (
              <UsageBar
                usage={usage}
                setUsage={updateUsage}
                accessToken={accessToken}
              />
            )}
            <div
              className="team-chat-messages"
              ref={chatMessagesRef}
              onScroll={handleMessagesScroll}
              aria-live="polite"
            >
              {messages.length === 0 && !isLoadingChats && !error && (
                <p className="chat-empty">
                  Start a new conversation with your AI team.
                </p>
              )}
              <AnimatePresence initial={false}>
                {messages.map((chatMessage, index) => (
                  <motion.div
                    className={`chat-message ${chatMessage.role}`}
                    key={`${activeConversationId}-${chatMessage.role}-${index}`}
                    initial={{ opacity: 0, y: 18, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{
                      duration: 0.25,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <ReactMarkdown remarkPlugins={[remarkBreaks]}>
                      {chatMessage.text ||
                        (chatMessage.role === "assistant" && isSending ? "Thinking..." : "")}
                    </ReactMarkdown>
                  </motion.div>
                ))}
              </AnimatePresence>
              {error && <p className="team-chat-error">{error}</p>}
            </div>
            <form className="team-chat-compose expanded" onSubmit={sendMessage}>
              <textarea
                ref={messageInputRef}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={
                  connected
                    ? "Message your AI team..."
                    : "Log in or create an account to chat"
                }
                aria-label="Message your AI team"
                maxLength={connected ? undefined : 4000}
                rows="1"
                disabled={isLoadingChats || !connected}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form.requestSubmit();
                  }
                }}
              />
              <SkillMenu selected={skill} onSelect={setSkill} />
              <button
                type="submit"
                className="chat-send"
                aria-label="Send message"
                disabled={!connected || isSending || isLoadingChats || !message.trim()}
              >
                ↑
              </button>
            </form>
          </section>
        )}
      </section>

      <aside className="manager-floor" aria-label="Project manager workspace">
        <div className="manager-stage">
          <video
            className="manager-video"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            aria-label="Project manager"
          >
            <source src="/avatar/project-manager.mp4" type="video/mp4" />
          </video>
        </div>
        <p className="manager-name">Project manager</p>
        <section className="assigned-work">
          <h2>Assigned work <em>0</em></h2>
          <p>No tasks assigned yet.</p>
        </section>
      </aside>
    </main>
  );
}

function SimulationsPage({ onHome }) {
  return (
    <main className="simulations-page">
      <div className="simulations-content">
        <button className="simulation-back" type="button" onClick={onHome}>
          <span aria-hidden="true">←</span> Back to home
        </button>
      </div>
    </main>
  );
}

export default function App() {
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [adminSession, setAdminSession] = useState(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState("checking");
  const [adminError, setAdminError] = useState("");
  const [page, setPage] = useState(
    window.location.pathname.replace(/\/+$/, "") === "/simulations"
      ? "simulations"
      : window.location.hash === "#admin"
        ? "admin"
      : window.location.hash === "#team" || window.location.hash === "#download"
      ? "team"
      : window.location.hash === "#signup"
        ? "signup"
        : window.location.hash === "#login"
          ? "login"
          : window.location.hash === "#equity"
            ? "equity"
            : "home",
  );

  useEffect(() => {
    const syncHash = () => {
      if (window.location.pathname.replace(/\/+$/, "") === "/simulations") {
        setPage("simulations");
      } else if (window.location.hash === "#admin") {
        setAdminSession(null);
        setAdminAuthStatus("checking");
        setPage("admin");
      } else if (window.location.hash === "#team" || window.location.hash === "#download") {
        setPage("team");
      } else if (window.location.hash === "#signup") {
        setPage("signup");
      } else if (window.location.hash === "#login") {
        setPage("login");
      } else if (window.location.hash === "#equity") {
        setPage("equity");
      } else {
        setPage("home");
      }
    };

    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, []);

  useEffect(() => {
    if (page !== "admin") return undefined;

    let active = true;
    let authEventCount = 0;

    function redirectHome() {
      if (!active) return;
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
      setAdminSession(null);
      setAdminAuthStatus("checking");
      setAdminError("");
      setPage("home");
    }

    function updateSession(session) {
      authEventCount += 1;
      if (!active) return;

      if (!session?.access_token) {
        redirectHome();
        return;
      }
      setAdminAuthStatus("checking");
      setAdminSession(session);
    }

    if (!supabase) {
      redirectHome();
      return undefined;
    }

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => updateSession(session),
    );
    const initialAuthEventCount = authEventCount;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || authEventCount !== initialAuthEventCount) return;
        if (error) {
          redirectHome();
          return;
        }
        updateSession(data.session);
      })
      .catch(redirectHome);

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [page]);

  useEffect(() => {
    if (page !== "admin" || !adminSession?.access_token) return undefined;

    let active = true;
    verifyAdminAccess(adminSession.access_token)
      .then(() => {
        if (active) {
          setAdminAuthStatus("authorized");
          setAdminError("");
        }
      })
      .catch(() => {
        if (!active) return;
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
        setAdminSession(null);
        setAdminAuthStatus("checking");
        setAdminError("");
        setPage("home");
      });

    return () => {
      active = false;
    };
  }, [adminSession, page]);

  function scrollToAgents(event) {
    event?.preventDefault();
    window.history.pushState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#agents`,
    );
    document.getElementById("agents")?.scrollIntoView({ behavior: "smooth" });
  }

  function openEquity(event) {
    event?.preventDefault();
    window.location.hash = "equity";
    setPage("equity");
  }

  function openSimulations(event) {
    event?.preventDefault();
    window.history.pushState(null, "", "/simulations");
    setPage("simulations");
    window.scrollTo({ top: 0 });
  }

  function openTeam() {
    window.history.pushState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#team`,
    );
    setPage("team");
  }

  function openAgent(agent) {
    setSelectedAgent(agent);
    setCartOpen(false);
    openTeam();
  }

  function addToCart(agent) {
    if (agent.name !== ACTIVE_AGENT) return;
    setCartItems((current) =>
      current.some((item) => item.number === agent.number)
        ? current
        : [...current, agent],
    );
  }

  function removeFromCart(agentNumber) {
    setCartItems((current) =>
      current.filter((item) => item.number !== agentNumber),
    );
  }

  function checkoutCart() {
    if (!cartItems.length) return;
    setSelectedAgent(null);
    setCartOpen(false);
    openTeam();
  }

  function openSignUp() {
    window.location.hash = "signup";
    setPage("signup");
  }

  function openLogin() {
    window.location.hash = "login";
    setPage("login");
  }

  function goHome() {
    const pathname =
      window.location.pathname.replace(/\/+$/, "") === "/simulations"
        ? "/"
        : window.location.pathname;
    history.pushState(null, "", pathname + window.location.search);
    setPage("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function logoutAdmin() {
    if (!supabase) {
      goHome();
      return;
    }

    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) {
      setAdminError(logoutError.message);
      return;
    }
    goHome();
  }

  if (page === "simulations") {
    return <SimulationsPage onHome={goHome} />;
  }

  if (page === "admin") {
    if (adminAuthStatus !== "authorized") {
      return (
        <main className="team-chat-page" role="status">
          Verifying CEO access...
        </main>
      );
    }

    return (
      <AdminDashboard
        error={adminError}
        onLogout={logoutAdmin}
      />
    );
  }

  if (page === "team") {
    return (
      <TeamChatPage
        onHome={goHome}
        onSignUp={openSignUp}
        onLogin={openLogin}
        selectedAgent={selectedAgent}
      />
    );
  }

  if (page === "signup") {
    return <SignupPage onBack={openTeam} onAuthenticated={openTeam} />;
  }

  if (page === "login") {
    return <LoginPage onBack={openTeam} onAuthenticated={openTeam} />;
  }

  if (page === "equity") {
    return <PartnerPage onHome={goHome} />;
  }

  return (
    <main id="top" className="singularity-site">
      <section className="hero-shell">
        <MoonLaptop
          className="moon-laptop-canvas"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
          }}
        />
        <div className="hero-shade" />

        <header className="site-header shell">
          <a
            className="brand-lockup"
            href="#top"
            aria-label="Singularity home"
          >
            <span className="brand-mark">S</span>
            <span>singularity</span>
          </a>

          <nav className="main-nav" aria-label="Main navigation">
            <a href="#agents">AI team</a>
            <a href="#contact">Contact</a>
            <a href="#equity" onClick={openEquity}>Earn equity</a>
            <a href="/simulations" onClick={openSimulations}>Simulation</a>
          </nav>

          <a
            className="nav-cta"
            href="#agents"
            onClick={scrollToAgents}
          >
            Get your team <ArrowIcon />
          </a>
        </header>

        <div className="hero-content shell">
          <div className="hero-copy">
            <p className="hero-kicker">
              <span className="status-dot" />
              YOUR AI-POWERED OPERATIONS TEAM
            </p>

            <h1>
              Run your business.
              <br />
              <em>Not the busywork.</em>
            </h1>

            <p className="hero-description">
              Meet Singularity — eight AI agents working together to simplify
              product management, projects, operations, logistics, and inventory.
            </p>

            <div className="hero-actions">
              <a
                className="button button-light"
                href="#agents"
                onClick={scrollToAgents}
              >
                Meet your AI team <ArrowIcon />
              </a>
            </div>

          </div>
        </div>
      </section>

      <section className="agents-section" id="agents">
        <div className="shell">
          <div className="section-heading">
            <div>
              <div className="section-label">
                <span>02</span> / YOUR AI TEAM
              </div>
              <h2>
                Eight agents.
                <br />
                <em>One smoother business.</em>
              </h2>
            </div>
            <p>
              Purpose-built support for the work that keeps your business moving.
            </p>
          </div>

          <div className="agent-grid">
            {agents.map((agent) => {
              const available = agent.name === ACTIVE_AGENT;
              const added = cartItems.some(
                (item) => item.number === agent.number,
              );
              const cardContent = (
                <>
                  <div className="agent-card-top">
                    <span>{agent.number}</span>
                    <span className="agent-symbol">↗</span>
                  </div>
                  <div className="agent-graphic">
                    <span className="graphic-ring ring-a" />
                    <span className="graphic-ring ring-b" />
                    <span className="graphic-core">S</span>
                  </div>
                  <h3>{agent.name}</h3>
                  <p>{agent.detail}</p>
                </>
              );
              return (
                <article
                  className={`agent-card ${available ? "" : "maintenance"}`}
                  key={agent.number}
                >
                  {!available && (
                    <span className="agent-maintenance">On maintenance</span>
                  )}
                  {available ? (
                    <a
                      className="agent-card-select"
                      href="#team"
                      onClick={(event) => {
                        event.preventDefault();
                        openAgent(agent);
                      }}
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <div className="agent-card-select" aria-disabled="true">
                      {cardContent}
                    </div>
                  )}
                  <div className="agent-price">
                    <span>Free trial</span>
                    <button
                      type="button"
                      className={`agent-hire-button ${added ? "added" : ""} ${available ? "" : "unavailable"}`}
                      aria-pressed={available ? added : undefined}
                      disabled={!available}
                      onClick={() => addToCart(agent)}
                    >
                      {!available ? "Unavailable" : added ? "Added to cart" : "Hire"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="systems-section shell">
        <div className="systems-copy">
          <div className="section-label">
            <span>03</span> / BUILT TO WORK TOGETHER
          </div>
          <h2>
            Less juggling.
            <br />
            <em>More momentum.</em>
          </h2>
          <p>
            Bring essential business workflows into one connected experience.
            Let your AI team take care of the repeatable work while you focus on
            what comes next.
          </p>
          <a
            className="button button-dark"
            href="#agents"
            onClick={scrollToAgents}
          >
            Get your team <ArrowIcon />
          </a>
        </div>

        <div className="dashboard-card">
          <div className="dashboard-top">
            <span className="dashboard-brand">
              <i>S</i> Singularity / Workspace
            </span>
            <span className="live-label">
              <b /> LIVE OVERVIEW
            </span>
          </div>

          <div className="dashboard-welcome">
            <small>YOUR BUSINESS, AT A GLANCE</small>
            <h3>
              Good things are
              <br />
              in motion.
            </h3>
          </div>

          <div className="dashboard-stats">
            <div>
              <small>AI AGENTS</small>
              <strong>08</strong>
              <span>Ready to assist</span>
            </div>
            <div>
              <small>WORKFLOWS</small>
              <strong>24</strong>
              <span>In your workspace</span>
            </div>
            <div>
              <small>FOCUS</small>
              <strong>∞</strong>
              <span>On growing your business</span>
            </div>
          </div>

          <div className="activity-list">
            <div>
              <span className="activity-icon">↗</span>
              <span>
                <b>Product workflow</b>
                <small>Organized and ready</small>
              </span>
              <em>Updated</em>
            </div>
            <div>
              <span className="activity-icon orange-icon">✳</span>
              <span>
                <b>Operations assistant</b>
                <small>Routine tasks streamlined</small>
              </span>
              <em>Active</em>
            </div>
          </div>
        </div>
      </section>

      <section className="closing-cta">
        <img
          src="https://cofounder.co/_next/image?url=%2Fbuild-ui-bits%2Fright-bottom-decor.png&w=1920&q=75&dpl=dpl_C2EeWT1BZmhZRp6iaFqTtPEj56Mc"
          alt=""
        />
        <div className="shell closing-content">
          <div className="section-label">
            <span>04</span> / GET STARTED
          </div>
          <h2>
            Make room for
            <br />
            <em>what matters.</em>
          </h2>
          <p>Your AI team is ready when you are.</p>
          <a
            className="button button-light"
            href="#agents"
            onClick={scrollToAgents}
          >
            Get your team <ArrowIcon />
          </a>
        </div>
      </section>

      <footer className="site-footer" id="contact">
        <div className="shell footer-main">
          <div className="footer-brand">
            <a className="brand-lockup" href="#top">
              <span className="brand-mark">S</span>
              <span>singularity</span>
            </a>
            <p>
              AI-powered operations.
              <br />
              More room to grow.
            </p>
          </div>

          <div className="footer-column">
            <small>EXPLORE</small>
            <a href="#agents">AI team</a>
            <a href="#agents" onClick={scrollToAgents}>
              Choose your team
            </a>
          </div>

          <div className="footer-column">
            <small>CONNECT</small>
            <a
              href="https://instagram.com/singularity_app"
              target="_blank"
              rel="noreferrer"
            >
              Instagram ↗
            </a>
            <a
              href="https://instagram.com/praharsh.chawda"
              target="_blank"
              rel="noreferrer"
            >
              Founder Instagram ↗
            </a>
            <a
              href="https://x.com/praharsh_chawda"
              target="_blank"
              rel="noreferrer"
            >
              X / Twitter ↗
            </a>
            <a href="mailto:praharshchhawda@gmail.com">Email ↗</a>
          </div>
        </div>

        <div className="shell footer-bottom">
          <span>© {new Date().getFullYear()} Singularity</span>
          <span>Built for a smarter way to work.</span>
        </div>
      </footer>
      <div className="site-cart">
        {cartOpen && (
          <section className="cart-panel" aria-label="Shopping cart">
            <div className="cart-panel-heading">
              <h2>Your cart</h2>
              <button
                type="button"
                className="cart-close"
                aria-label="Close cart"
                onClick={() => setCartOpen(false)}
              >
                ×
              </button>
            </div>
            {cartItems.length ? (
              <>
                <ul className="cart-items">
                  {cartItems.map((item) => (
                    <li key={item.number}>
                      <span>{item.name}</span>
                      <span>Free trial</span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name} from cart`}
                        onClick={() => removeFromCart(item.number)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="cart-total">
                  <span>Total</span>
                  <strong>Free trial</strong>
                </div>
              </>
            ) : (
              <p className="cart-empty">Your cart is empty.</p>
            )}
            <button
              type="button"
              className="cart-checkout"
              disabled={!cartItems.length}
              onClick={checkoutCart}
            >
              Checkout
            </button>
          </section>
        )}
        <button
          type="button"
          className="cart-toggle"
          aria-expanded={cartOpen}
          aria-label={`Open cart, ${cartItems.length} items`}
          onClick={() => setCartOpen((open) => !open)}
        >
          <svg
            className="cart-toggle-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M3 4h2l2.2 11.5h11.3L21 8H6" />
            <circle cx="9" cy="19" r="1.2" />
            <circle cx="17" cy="19" r="1.2" />
          </svg>
          Cart
          <span className="cart-count">{cartItems.length}</span>
        </button>
      </div>
    </main>
  );
}
