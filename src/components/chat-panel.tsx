"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { getDomain, type DomainId } from "@/lib/domains";
import { ReviewGate } from "@/components/review-gate";

type ChatPanelProps = {
  domain: DomainId;
};

export type ChatPanelHandle = {
  sendPrompt: (text: string) => void;
};

function getText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

export const ChatPanel = forwardRef<ChatPanelHandle, ChatPanelProps>(
  function ChatPanel({ domain }, ref) {
  const domainRef = useRef(domain);
  const [input, setInput] = useState("");
  const [modifyHint, setModifyHint] = useState<string | null>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    domainRef.current = domain;
  }, [domain]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({ domain: domainRef.current }),
      }),
    [],
  );

  const {
    messages,
    sendMessage,
    status,
    error,
    setMessages,
    addToolApprovalResponse,
  } = useChat({
    id: `nexus-${domain}`,
    transport,
  });

  useEffect(() => {
    setMessages([]);
    setInput("");
    setModifyHint(null);
  }, [domain, setMessages]);

  useEffect(() => {
    const list = messageListRef.current;
    if (!list) return;
    list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const domainMeta = getDomain(domain);
  const busy = status === "submitted" || status === "streaming";

  useImperativeHandle(
    ref,
    () => ({
      sendPrompt: (text: string) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        setModifyHint(null);
        void sendMessage({ text: trimmed });
      },
    }),
    [sendMessage],
  );

  return (
    <section className="chat-panel">
      <header className="chat-header">
        <div>
          <p className="eyebrow">Active domain</p>
          <h2>{domainMeta.label}</h2>
          <p className="muted">{domainMeta.description}</p>
        </div>
        <div
          className={`status-pill status-${status === "ready" ? "ready" : status}`}
        >
          {status}
        </div>
      </header>

      <div className="message-list" aria-live="polite" ref={messageListRef}>
        {messages.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">Ready in {domainMeta.shortLabel}</p>
            <p>
              {domain === "contract"
                ? "Ingest a contract above, then ask Nexus to extract terms, score risk, build the renewal calendar, or draft a negotiation brief — without inventing clauses."
                : domain === "compliance"
                  ? "Create an assessment above, then ask Nexus to map evidence, surface gaps, or draft a remediation roadmap — without inventing controls."
                  : domain === "underwriting"
                    ? "Intake a case above, then ask Nexus to score risk, flag issues, or draft a decision memo — numbers stay grounded in source data."
                    : domain === "engineering"
                      ? "Capture an issue above, then ask Nexus for architecture notes, quality flags, a fix plan, or a PR draft — no invented APIs."
                      : domain === "research"
                        ? "Create a brief above, then ask Nexus to structure notes, citations, and synthesis — sources are never invented."
                        : "Ask Nexus to analyze a contract, map compliance evidence, draft an underwriting memo, debug engineering work, or research a topic."}
            </p>
            <p className="muted">
              High-stakes actions open a human review gate — Approve, Modify, or
              Reject — before anything executes.
            </p>
          </div>
        ) : null}

        {messages.map((message) => (
          <article
            key={message.id}
            className={
              message.role === "user" ? "message message-user" : "message"
            }
          >
            <div className="message-role">
              {message.role === "user" ? "You" : "Nexus"}
            </div>
            <div className="message-body">
              {message.parts.map((part, index) => {
                if (part.type === "text" && part.text) {
                  return (
                    <div key={`${message.id}-text-${index}`} className="prose">
                      {part.text}
                    </div>
                  );
                }

                if (part.type === "tool-proposeAction") {
                  const inputData = part.input as
                    | {
                        title?: string;
                        summary?: string;
                        impact?: string;
                        confidence?: string;
                      }
                    | undefined;

                  if (part.state === "approval-requested") {
                    if (part.approval?.isAutomatic) {
                      return (
                        <div
                          key={part.toolCallId}
                          className="tool-status"
                        >
                          Checking approval…
                        </div>
                      );
                    }

                    return (
                      <ReviewGate
                        key={part.toolCallId}
                        title={inputData?.title ?? "Proposed action"}
                        summary={inputData?.summary ?? ""}
                        impact={inputData?.impact ?? ""}
                        confidence={inputData?.confidence ?? "medium"}
                        requestReason={part.approval?.requestReason}
                        onApprove={() =>
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: true,
                          })
                        }
                        onReject={(reason) =>
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: false,
                            reason,
                          })
                        }
                        onModify={(modification) => {
                          setModifyHint(modification);
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: false,
                            reason: `Modify before execution: ${modification}`,
                          });
                        }}
                      />
                    );
                  }

                  if (part.state === "output-available") {
                    return (
                      <div key={part.toolCallId} className="tool-result">
                        Action approved and recorded.
                      </div>
                    );
                  }

                  if (part.state === "output-denied") {
                    return (
                      <div key={part.toolCallId} className="tool-denied">
                        Action rejected
                        {part.approval?.reason
                          ? `: ${part.approval.reason}`
                          : "."}
                      </div>
                    );
                  }

                  if (part.state === "approval-responded") {
                    return (
                      <div key={part.toolCallId} className="tool-status">
                        Decision recorded:{" "}
                        {part.approval?.approved ? "approved" : "rejected"}.
                      </div>
                    );
                  }
                }

                if (
                  typeof part.type === "string" &&
                  part.type.startsWith("tool-") &&
                  "state" in part
                ) {
                  const toolName = part.type.replace("tool-", "");
                  if (
                    part.state === "output-available" ||
                    part.state === "input-available"
                  ) {
                    return (
                      <div key={`${message.id}-${index}`} className="tool-chip">
                        Tool · {toolName} · {part.state}
                      </div>
                    );
                  }
                }

                return null;
              })}
            </div>
          </article>
        ))}

        {modifyHint ? (
          <div className="modify-banner">
            Modification requested: {modifyHint}. Nexus will revise on the next
            turn.
          </div>
        ) : null}

        {error ? (
          <div className="error-banner" role="alert">
            {error.message ||
              "Chat request failed. Configure an AI provider (AI Gateway, custom base URL + key, or OpenAI) in env or Settings."}
          </div>
        ) : null}

        <div ref={bottomRef} />
      </div>

      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          const text = input.trim();
          if (!text || busy) return;
          setModifyHint(null);
          sendMessage({ text });
          setInput("");
        }}
      >
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={`Message Nexus in ${domainMeta.shortLabel}…`}
          rows={3}
          disabled={busy}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="composer-footer">
          <span className="muted">
            Shift+Enter for newline · structured Nexus outputs by default
          </span>
          <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>
            {busy ? "Working…" : "Send"}
          </button>
        </div>
      </form>

      {/* Keep last user text accessible for debugging empty renders */}
      <span className="sr-only">{messages.map(getText).join(" ")}</span>
    </section>
  );
},
);
