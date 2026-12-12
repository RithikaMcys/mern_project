import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BrainCircuit, Send, Sparkles } from "lucide-react";

import API from "../services/api";
import "./AiAssistant.css";

const starterMessage = {
  role: "assistant",
  text: "Hi! I’m your PulseWorks AI assistant. Ask me about your projects, tasks, deadlines, or ways to organize your work."
};

const suggestions = [
  "Summarize my current tasks",
  "What should I focus on next?",
  "Do I have any overdue tasks?"
];

export default function AiAssistant() {
  const [messages, setMessages] = useState([starterMessage]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (value = draft) => {
    const message = value.trim();

    if (!message || sending) return;

    const conversation = messages.slice(1);
    setMessages((current) => [...current, { role: "user", text: message }]);
    setDraft("");
    setError("");
    setSending(true);

    try {
      const response = await API.post("/ai/chat", {
        message,
        history: conversation.map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          text: item.text
        }))
      });

      setMessages((current) => [
        ...current,
        { role: "assistant", text: response.data.reply }
      ]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Could not reach the AI assistant. Check that the server is running and try again."
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  return (
    <main className="ai-chat-page">
      <header className="ai-chat-topbar">
        <Link to="/dashboard" className="ai-chat-back">
          <ArrowLeft size={17} /> Dashboard
        </Link>
        <span className="ai-chat-brand">
          <BrainCircuit size={19} /> PULSEWORKS AI
        </span>
      </header>

      <section className="ai-chat-shell" aria-label="AI assistant chat">
        <div className="ai-chat-heading">
          <span><Sparkles size={15} /> WORKSPACE ASSISTANT</span>
          <h1>How can I help?</h1>
          <p>Ask questions about your workspace or get help planning your next steps.</p>
        </div>

        <div className="ai-chat-messages" aria-live="polite">
          {messages.map((message, index) => (
            <div
              className={`ai-chat-message ai-chat-message-${message.role}`}
              key={`${message.role}-${index}`}
            >
              {message.role === "assistant" && (
                <span className="ai-chat-avatar"><BrainCircuit size={17} /></span>
              )}
              <p>{message.text}</p>
            </div>
          ))}

          {sending && (
            <div className="ai-chat-message ai-chat-message-assistant">
              <span className="ai-chat-avatar"><BrainCircuit size={17} /></span>
              <p className="ai-chat-thinking">Thinking...</p>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {messages.length === 1 && (
          <div className="ai-chat-suggestions">
            {suggestions.map((suggestion) => (
              <button
                type="button"
                key={suggestion}
                onClick={() => sendMessage(suggestion)}
                disabled={sending}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {error && <p className="ai-chat-error" role="alert">{error}</p>}

        <form className="ai-chat-form" onSubmit={handleSubmit}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message PulseWorks AI..."
            aria-label="Message PulseWorks AI"
            rows={2}
            maxLength={2000}
            disabled={sending}
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={sending || !draft.trim()}
          >
            <Send size={18} />
          </button>
          <small>Enter to send · Shift + Enter for a new line</small>
        </form>
      </section>
    </main>
  );
}
