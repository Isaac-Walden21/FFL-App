"use client";

import { format } from "date-fns";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  timestamp?: Date;
  themeColor?: string;
}

/** Very small inline markdown renderer: **bold** and [text](url) links. */
function renderMarkdown(text: string): React.ReactNode[] {
  // Split on **bold** and [label](url) patterns
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);

  return parts.map((part, i) => {
    // Bold
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }

    // Markdown link
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:opacity-80"
        >
          {linkMatch[1]}
        </a>
      );
    }

    return <span key={i}>{part}</span>;
  });
}

export function ChatMessage({
  role,
  content,
  timestamp,
  themeColor = "#2563eb",
}: ChatMessageProps) {
  const isUser = role === "user";
  const time = timestamp ? format(timestamp, "h:mm a") : null;

  return (
    <div
      className={`flex w-full mb-3 ${isUser ? "justify-end" : "justify-start"}`}
    >
      <div className={`flex flex-col max-w-[80%] ${isUser ? "items-end" : "items-start"}`}>
        {/* Bubble */}
        <div
          className={`px-3 py-2 rounded-2xl text-sm leading-relaxed break-words ${
            isUser
              ? "text-white rounded-br-sm"
              : "bg-gray-100 text-gray-800 rounded-bl-sm"
          }`}
          style={
            isUser
              ? { backgroundColor: themeColor }
              : undefined
          }
        >
          {renderMarkdown(content)}
        </div>

        {/* Timestamp */}
        {time && (
          <span className="text-[10px] text-gray-400 mt-0.5 px-1">{time}</span>
        )}
      </div>
    </div>
  );
}
