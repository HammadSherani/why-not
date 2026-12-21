import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { formatDateTime } from "@/components/admin/ui";
import type { AdminChatMessage } from "@/types";

/** Read-only chat: the highlighted (reported) person on the left, the other on the right. */
export default function ChatTranscript({
  messages,
  left,
  right,
  highlight,
}: {
  messages: AdminChatMessage[];
  left: { id: string; name: string };
  right: { id: string; name: string };
  /** Ids of the reported people. */
  highlight: string[];
}) {
  return (
    <ol className="space-y-3">
      {messages.map((message) => {
        const isLeft = message.senderId === left.id;
        const reported = highlight.includes(message.senderId);
        return (
          <li key={message.id} className={`flex flex-col ${isLeft ? "items-start" : "items-end"}`}>
            <p className="mb-1 text-[11px] text-black/60 dark:text-white/60">
              <span className={`font-semibold ${reported ? "text-[#ff5870]" : "text-black/65 dark:text-white/65"}`}>
                {isLeft ? left.name : right.name}
              </span>{" "}
              · {formatDateTime(message.createdAt)}
            </p>
            <div
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-[13px] [overflow-wrap:anywhere] sm:max-w-[70%] ${
                reported ? "bg-[#ff5870]/10" : "bg-black/[0.05] dark:bg-white/[0.07]"
              } ${isLeft ? "rounded-tl-sm" : "rounded-tr-sm"}`}
            >
              {message.kind === "PLAN" ? (
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={14} className="shrink-0" />
                  Shared a plan:{" "}
                  {message.sharedPlan ? (
                    <Link href={`/admin/plans/${message.sharedPlan.id}`} className="font-medium hover:text-[#ff5870]">
                      {message.sharedPlan.title}
                    </Link>
                  ) : (
                    "deleted plan"
                  )}
                </span>
              ) : (
                message.text
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
