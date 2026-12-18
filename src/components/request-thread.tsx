"use client";
import { cn } from "./ui";

export type ThreadMessage = { id: string; fromPlatform: boolean; author: string; body: string; when: string };

/** Conversa de uma solicitação. `side` diz quem está olhando, para alinhar as próprias mensagens à direita. */
export function RequestThread({ messages, side }: { messages: ThreadMessage[]; side: "platform" | "client" }) {
  return (
    <ul className="space-y-2">
      {messages.map((m) => {
        const mine = m.fromPlatform === (side === "platform");
        return (
          <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] rounded-[10px] border px-3 py-2 text-sm", mine ? "border-transparent bg-tint" : "border-line bg-surface")}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className="mt-1 text-[11px] text-muted">{m.fromPlatform ? `DRAP · ${m.author}` : m.author} · {m.when}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
