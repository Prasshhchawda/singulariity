import { useEffect, useMemo, useState } from "react";
import {
  loadAdminCustomers,
  loadConversationMessages,
  loadCustomerConversations,
} from "../services/adminService";

function formatTimestamp(value) {
  if (!value) return "Time unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getTimestamp(value) {
  const timestamp = Date.parse(value || "");
  return Number.isNaN(timestamp) ? null : timestamp;
}

export default function AdminDashboard({ error = "", onLogout }) {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true);
  const [customersError, setCustomersError] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [conversationState, setConversationState] = useState({
    customerId: null,
    items: [],
    error: "",
  });
  const [messageState, setMessageState] = useState({
    customerId: null,
    conversationId: null,
    items: [],
    error: "",
  });

  useEffect(() => {
    let active = true;

    loadAdminCustomers()
      .then((loadedCustomers) => {
        if (active) setCustomers(loadedCustomers);
      })
      .catch((loadError) => {
        if (active) setCustomersError(loadError.message);
      })
      .finally(() => {
        if (active) setIsLoadingCustomers(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return customers;

    return customers.filter((customer) =>
      [customer.name, customer.email]
        .filter(Boolean)
        .some((value) => value.toLocaleLowerCase().includes(query)),
    );
  }, [customers, search]);

  const selectedCustomer =
    filteredCustomers.find((customer) => customer.id === selectedCustomerId) ||
    filteredCustomers[0] ||
    null;

  useEffect(() => {
    if (!selectedCustomer?.id) return undefined;

    let active = true;
    const customerId = selectedCustomer.id;

    loadCustomerConversations(customerId)
      .then((items) => {
        if (active) {
          setConversationState({
            customerId,
            items,
            error: "",
          });
        }
      })
      .catch((loadError) => {
        if (active) {
          setConversationState({
            customerId,
            items: [],
            error: loadError.message,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedCustomer?.id]);

  const isLoadingConversations =
    Boolean(selectedCustomer) &&
    conversationState.customerId !== selectedCustomer.id;
  const conversationsError =
    conversationState.customerId === selectedCustomer?.id
      ? conversationState.error
      : "";

  const conversations = useMemo(() => {
      const currentConversations =
        conversationState.customerId === selectedCustomer?.id
          ? conversationState.items
          : [];
      return [...currentConversations].sort((left, right) => {
        const leftTime = getTimestamp(left.updated_at || left.created_at);
        const rightTime = getTimestamp(right.updated_at || right.created_at);
        if (leftTime === null) return rightTime === null ? 0 : 1;
        if (rightTime === null) return -1;
        return rightTime - leftTime;
      });
    }, [conversationState, selectedCustomer?.id]);

  const selectedConversation =
    conversations.find(
      (conversation) => conversation.id === selectedConversationId,
    ) ||
    conversations[0] ||
    null;

  useEffect(() => {
    if (!selectedCustomer?.id || !selectedConversation?.id) {
      return undefined;
    }

    let active = true;
    const customerId = selectedCustomer.id;
    const conversationId = selectedConversation.id;

    loadConversationMessages(customerId, conversationId)
      .then((items) => {
        if (active) {
          setMessageState({
            customerId,
            conversationId,
            items,
            error: "",
          });
        }
      })
      .catch((loadError) => {
        if (active) {
          setMessageState({
            customerId,
            conversationId,
            items: [],
            error: loadError.message,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedCustomer?.id, selectedConversation?.id]);

  const messagesMatchCurrentSelection =
    messageState.customerId === selectedCustomer?.id &&
    messageState.conversationId === selectedConversation?.id;
  const messages = useMemo(
    () => {
      const currentMessages = messagesMatchCurrentSelection
        ? messageState.items
        : [];
      return [...currentMessages].sort((left, right) => {
        const leftTime = getTimestamp(left.created_at);
        const rightTime = getTimestamp(right.created_at);
        if (leftTime === null) return rightTime === null ? 0 : 1;
        if (rightTime === null) return -1;
        return leftTime - rightTime;
      });
    },
    [messageState, messagesMatchCurrentSelection],
  );
  const isLoadingMessages =
    Boolean(selectedConversation) &&
    !messagesMatchCurrentSelection;
  const messagesError = messagesMatchCurrentSelection ? messageState.error : "";

  const hasCustomers = filteredCustomers.length > 0;

  return (
    <div className="admin-dashboard">
      <style>{`
        .admin-dashboard {
          min-height: 100dvh;
          display: flex;
          flex-direction: column;
          background: #fbfbf8;
          color: #242520;
          font-family: "ttNeoris", "Inter", system-ui, sans-serif;
        }

        .admin-dashboard *,
        .admin-dashboard *::before,
        .admin-dashboard *::after {
          box-sizing: border-box;
        }

        .admin-dashboard__header {
          min-height: 68px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 12px 24px;
          border-bottom: 1px solid #e7e7e1;
          background: #fbfbf8;
        }

        .admin-dashboard__brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .admin-dashboard__logo {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          border: 1px solid #242520;
          border-radius: 50%;
          color: #242520;
          font-size: 17px;
          font-weight: 600;
        }

        .admin-dashboard__title {
          margin: 0;
          font-size: 16px;
          font-weight: 600;
        }

        .admin-dashboard__logout {
          min-height: 36px;
          padding: 0 14px;
          border: 1px solid #deded8;
          border-radius: 9px;
          background: #fff;
          color: inherit;
          font: inherit;
          cursor: pointer;
        }

        .admin-dashboard__logout:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .admin-dashboard__layout {
          min-height: 0;
          flex: 1;
          display: grid;
          grid-template-columns: minmax(230px, 290px) minmax(0, 1fr);
        }

        .admin-dashboard__sidebar {
          min-width: 0;
          display: flex;
          flex-direction: column;
          border-right: 1px solid #e7e7e1;
          background: #f5f5f1;
        }

        .admin-dashboard__sidebar-heading {
          margin: 0;
          padding: 22px 18px 12px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .admin-dashboard__search {
          width: calc(100% - 32px);
          min-height: 40px;
          margin: 0 16px 12px;
          padding: 0 12px;
          border: 1px solid #deded8;
          border-radius: 9px;
          background: #fff;
          color: inherit;
          font: inherit;
        }

        .admin-dashboard__customer-list {
          min-height: 0;
          overflow-y: auto;
          padding: 0 8px 14px;
        }

        .admin-dashboard__customer {
          width: 100%;
          display: block;
          padding: 11px 10px;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: inherit;
          text-align: left;
          cursor: pointer;
        }

        .admin-dashboard__customer[aria-current="true"] {
          background: #e8e8e2;
        }

        .admin-dashboard__customer-name,
        .admin-dashboard__customer-email {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .admin-dashboard__customer-name {
          font-size: 13px;
          font-weight: 600;
        }

        .admin-dashboard__customer-email {
          margin-top: 4px;
          color: #73746d;
          font-size: 11px;
        }

        .admin-dashboard__workspace {
          min-width: 0;
          padding: 26px clamp(16px, 3vw, 40px);
        }

        .admin-dashboard__customer-heading {
          padding-bottom: 20px;
          border-bottom: 1px solid #e7e7e1;
        }

        .admin-dashboard__customer-heading h2 {
          margin: 0;
          font-size: clamp(20px, 3vw, 26px);
          font-weight: 600;
        }

        .admin-dashboard__customer-heading p {
          margin: 6px 0 0;
          color: #73746d;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .admin-dashboard__detail-grid {
          min-width: 0;
          display: grid;
          grid-template-columns: minmax(210px, 280px) minmax(0, 1fr);
          gap: 24px;
          padding-top: 22px;
        }

        .admin-dashboard__section-title {
          margin: 0 0 12px;
          font-size: 13px;
          font-weight: 600;
        }

        .admin-dashboard__conversation-list {
          display: grid;
          align-content: start;
          gap: 6px;
        }

        .admin-dashboard__conversation {
          width: 100%;
          padding: 11px 12px;
          border: 1px solid transparent;
          border-radius: 9px;
          background: transparent;
          color: inherit;
          text-align: left;
          cursor: pointer;
        }

        .admin-dashboard__conversation[aria-current="true"] {
          border-color: #e1e1da;
          background: #fff;
        }

        .admin-dashboard__conversation-title,
        .admin-dashboard__conversation-time {
          display: block;
        }

        .admin-dashboard__conversation-title {
          font-size: 12px;
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .admin-dashboard__conversation-time {
          margin-top: 5px;
          color: #73746d;
          font-size: 10px;
        }

        .admin-dashboard__message-list {
          display: grid;
          align-content: start;
          gap: 10px;
        }

        .admin-dashboard__message {
          padding: 12px 14px;
          border: 1px solid #e7e7e1;
          border-radius: 11px;
          background: #fff;
        }

        .admin-dashboard__message--user {
          border-color: #e1e1da;
          background: #f1f1ec;
        }

        .admin-dashboard__message-meta {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 6px;
          color: #73746d;
          font-size: 10px;
        }

        .admin-dashboard__message-content {
          margin: 0;
          color: #292a25;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
          white-space: pre-wrap;
        }

        .admin-dashboard__status {
          margin: 14px 16px;
          color: #73746d;
          font-size: 12px;
          line-height: 1.5;
        }

        .admin-dashboard__status--error {
          color: #a52e24;
        }

        .admin-dashboard .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          clip-path: inset(50%);
        }

        .admin-dashboard__workspace > .admin-dashboard__status {
          margin: 22px 0;
        }

        @media (max-width: 760px) {
          .admin-dashboard__header {
            padding-right: 16px;
            padding-left: 16px;
          }

          .admin-dashboard__layout {
            grid-template-columns: minmax(180px, 30%) minmax(0, 1fr);
          }

          .admin-dashboard__detail-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 22px;
          }
        }

        @media (max-width: 520px) {
          .admin-dashboard__header {
            min-height: 60px;
          }

          .admin-dashboard__layout {
            display: flex;
            flex-direction: column;
          }

          .admin-dashboard__sidebar {
            max-height: 240px;
            border-right: 0;
            border-bottom: 1px solid #e7e7e1;
          }

          .admin-dashboard__sidebar-heading {
            padding-top: 14px;
          }

          .admin-dashboard__workspace {
            padding-top: 20px;
            padding-bottom: 28px;
          }
        }
      `}</style>

      <header className="admin-dashboard__header">
        <div className="admin-dashboard__brand">
          <span className="admin-dashboard__logo" aria-hidden="true">S</span>
          <h1 className="admin-dashboard__title">CEO Dashboard</h1>
        </div>
        <button
          className="admin-dashboard__logout"
          type="button"
          onClick={onLogout}
          disabled={!onLogout}
        >
          Log out
        </button>
      </header>

      <div className="admin-dashboard__layout">
        <aside className="admin-dashboard__sidebar" aria-label="Customers">
          <h2 className="admin-dashboard__sidebar-heading">Customers</h2>
          <label>
            <span className="sr-only">Search customers</span>
            <input
              className="admin-dashboard__search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search customers"
            />
          </label>

          {isLoadingCustomers ? (
            <p className="admin-dashboard__status" role="status">
              Loading customers…
            </p>
          ) : !hasCustomers ? (
            <p className="admin-dashboard__status">
              {customersError ? "Customer list unavailable." : "No customers found."}
            </p>
          ) : (
            <nav className="admin-dashboard__customer-list" aria-label="Customer list">
              {filteredCustomers.map((customer) => (
                <button
                  className="admin-dashboard__customer"
                  key={customer.id}
                  type="button"
                  aria-current={customer.id === selectedCustomer?.id}
                  onClick={() => {
                    setSelectedCustomerId(customer.id);
                    setSelectedConversationId(null);
                  }}
                >
                  <span className="admin-dashboard__customer-name">
                    {customer.name || customer.email || "Unnamed customer"}
                  </span>
                  {customer.email && (
                    <span className="admin-dashboard__customer-email">
                      {customer.email}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          )}
        </aside>

        <main className="admin-dashboard__workspace">
          {(error || customersError) && (
            <p className="admin-dashboard__status admin-dashboard__status--error" role="alert">
              {error || customersError}
            </p>
          )}

          {isLoadingCustomers ? (
            <p className="admin-dashboard__status" role="status">
              Loading customers…
            </p>
          ) : !selectedCustomer ? (
            <p className="admin-dashboard__status">
              {search ? "No customers match your search." : "Select a customer to view conversations."}
            </p>
          ) : (
            <>
              <section className="admin-dashboard__customer-heading" aria-labelledby="selected-customer">
                <h2 id="selected-customer">
                  {selectedCustomer.name || "Unnamed customer"}
                </h2>
                <p>{selectedCustomer.email || "Email unavailable"}</p>
              </section>

              <div className="admin-dashboard__detail-grid">
                <section aria-labelledby="customer-conversations">
                  <h3
                    className="admin-dashboard__section-title"
                    id="customer-conversations"
                  >
                    Conversation history
                  </h3>
                  {isLoadingConversations ? (
                    <p className="admin-dashboard__status" role="status">
                      Loading conversations…
                    </p>
                  ) : conversationsError ? (
                    <p className="admin-dashboard__status admin-dashboard__status--error" role="alert">
                      {conversationsError}
                    </p>
                  ) : conversations.length === 0 ? (
                    <p className="admin-dashboard__status">
                      No conversations for this customer.
                    </p>
                  ) : (
                    <div className="admin-dashboard__conversation-list">
                      {conversations.map((conversation) => (
                        <button
                          className="admin-dashboard__conversation"
                          key={conversation.id}
                          type="button"
                          aria-current={conversation.id === selectedConversation?.id}
                          onClick={() => setSelectedConversationId(conversation.id)}
                        >
                          <span className="admin-dashboard__conversation-title">
                            {conversation.title || "Untitled conversation"}
                          </span>
                          <span className="admin-dashboard__conversation-time">
                            {formatTimestamp(
                              conversation.updated_at || conversation.created_at,
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section aria-labelledby="conversation-messages">
                  <h3
                    className="admin-dashboard__section-title"
                    id="conversation-messages"
                  >
                    {selectedConversation?.title || "Messages"}
                  </h3>
                  {isLoadingMessages ? (
                    <p className="admin-dashboard__status" role="status">
                      Loading messages…
                    </p>
                  ) : messagesError ? (
                    <p className="admin-dashboard__status admin-dashboard__status--error" role="alert">
                      {messagesError}
                    </p>
                  ) : !selectedConversation ? (
                    <p className="admin-dashboard__status">
                      Select a conversation to read its messages.
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="admin-dashboard__status">
                      This conversation has no messages.
                    </p>
                  ) : (
                    <div className="admin-dashboard__message-list" aria-live="polite">
                      {messages.map((message, index) => {
                        const isUserMessage = message.role === "user";
                        return (
                          <article
                            className={`admin-dashboard__message ${
                              isUserMessage
                                ? "admin-dashboard__message--user"
                                : ""
                            }`}
                            key={message.id || `${message.created_at}-${index}`}
                          >
                            <div className="admin-dashboard__message-meta">
                              <strong>{isUserMessage ? "Customer" : "AI"}</strong>
                              <time dateTime={message.created_at || undefined}>
                                {formatTimestamp(message.created_at)}
                              </time>
                            </div>
                            <p className="admin-dashboard__message-content">
                              {message.content || message.text || ""}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
