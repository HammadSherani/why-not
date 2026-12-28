"use client";

import Image from "next/image";
import Link from "next/link";
import { useCategories } from "@/hooks/use-taxonomy";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Ban,
  BadgeCheck,
  CheckCheck,
  Flag,
  Heart,
  ChevronRight,
  Lock,
  MapPin,
  MessageCircle,
  MoreVertical,
  Search,
  Send,
  Smile,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useMe } from "@/hooks/use-me";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import ReportUserModal from "@/components/safety/ReportUserModal";
import { apiDelete, apiGet, apiPost, errorMessage } from "@/lib/api-client";
import { formatPlanDateTime } from "@/lib/plans";
import type { ChatMessage, ChatUser, Conversation } from "@/types";

// Chat is polled for now; real-time can replace these later.
const MESSAGES_POLL_MS = 4_000;
const CONVERSATIONS_POLL_MS = 10_000;
const POLL_OVERLAP_MS = 15_000;
const FALLBACK_PLAN_IMAGE = "/assets/sign-up.jpeg";
const QUICK_EMOJIS = ["😊", "😂", "😍", "🥰", "😎", "🤔", "👍", "🙏", "🎉", "❤️", "🔥", "✨", "☕", "🍕", "🌄", "📍"];

const avatarGradients = [
  "from-[#ff9472] to-[#ff5870]",
  "from-[#6a5cff] to-[#3d2b9e]",
  "from-[#4ade80] to-[#0f9b6c]",
  "from-[#38bdf8] to-[#2563eb]",
  "from-[#facc15] to-[#ea580c]",
  "from-[#f472b6] to-[#9d174d]",
  "from-[#a78bfa] to-[#4c1d95]",
];

const decorations = [
  { top: "2%", left: "8%", size: 14, rotate: -15, opacity: 0.5, icon: Heart },
  { top: "10%", left: "88%", size: 11, rotate: 15, opacity: 0.45, icon: Sparkles },
  { top: "78%", left: "4%", size: 12, rotate: 10, opacity: 0.4, icon: Sparkles },
  { top: "86%", left: "90%", size: 13, rotate: -10, opacity: 0.45, icon: Heart },
];

/** Same colour for the same person every time. */
function gradientFor(id: string) {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return avatarGradients[sum % avatarGradients.length];
}

const fullName = (user: Pick<ChatUser, "firstName" | "lastName">) => `${user.firstName} ${user.lastName}`.trim();

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "Today" / "Yesterday" / "Sat, May 24" */
function dayLabel(iso: string) {
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** Sidebar time: "10:30 AM" today, otherwise "May 24". */
function listTime(iso: string) {
  return dayLabel(iso) === "Today"
    ? formatTime(iso)
    : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Adds `incoming` to `current`, dropping duplicates (polling overlaps by design), oldest first. */
function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function previewFor(message: ChatMessage) {
  return message.kind === "TEXT" ? (message.text ?? "") : `📍 Shared a plan: ${message.sharedPlan?.title ?? ""}`;
}

/** Calls `callback` every `ms` while the tab is visible. */
function usePolling(callback: () => unknown, ms: number, enabled: boolean) {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  });
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void saved.current();
    }, ms);
    return () => clearInterval(timer);
  }, [ms, enabled]);
}

export default function ChatPage() {
  return (
    <Suspense>
      <Chat />
    </Suspense>
  );
}

function Chat() {
  const categories = useCategories();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { me } = useMe();
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("match"));
  const [messagesByMatch, setMessagesByMatch] = useState<Record<string, ChatMessage[]>>({});
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const [openPlanMenuId, setOpenPlanMenuId] = useState<string | null>(null);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const emojiMenuRef = useRef<HTMLDivElement>(null);
  const planMenuRef = useRef<HTMLDivElement>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Latest values for the polling callbacks.
  const selectedIdRef = useRef(selectedId);
  const messagesRef = useRef(messagesByMatch);
  useEffect(() => {
    selectedIdRef.current = selectedId;
    messagesRef.current = messagesByMatch;
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (emojiMenuRef.current && !emojiMenuRef.current.contains(event.target as Node)) {
        setIsEmojiOpen(false);
      }
      if (planMenuRef.current && !planMenuRef.current.contains(event.target as Node)) {
        setOpenPlanMenuId(null);
      }
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const updateConversation = useCallback((id: string, update: (conversation: Conversation) => Conversation) => {
    setConversations((current) => current?.map((item) => (item.id === id ? update(item) : item)) ?? current);
  }, []);

  const loadConversations = useCallback(async () => {
    const result = await apiGet<Conversation[]>("/api/matches");
    if (!result.success) {
      setConversations((current) => current ?? []);
      return;
    }
    // The open chat is read as it arrives, so don't flash an unread badge on it.
    const list = result.data.map((item) => (item.id === selectedIdRef.current ? { ...item, unreadCount: 0 } : item));
    setConversations(list);
    // Phones show the list first; opening a chat for them there would mark it read unseen.
    const fallback = window.matchMedia("(min-width: 768px)").matches ? (list[0]?.id ?? null) : null;
    setSelectedId((current) => (current && list.some((item) => item.id === current) ? current : fallback));
  }, []);

  const markRead = useCallback(
    (matchId: string) => {
      updateConversation(matchId, (item) => ({ ...item, unreadCount: 0 }));
      void apiPost(`/api/matches/${matchId}/read`);
    },
    [updateConversation],
  );

  /** First call loads the latest page; later calls fetch only what's new. */
  const loadMessages = useCallback(
    async (matchId: string) => {
      const existing = messagesRef.current[matchId];
      const last = existing?.at(-1);
      // Look back a little: a message sent at the same moment as ours can get an earlier timestamp
      // but be saved after we polled, and would be skipped for good. mergeMessages drops repeats.
      const query = last
        ? `?after=${encodeURIComponent(new Date(new Date(last.createdAt).getTime() - POLL_OVERLAP_MS).toISOString())}`
        : "";
      const result = await apiGet<ChatMessage[]>(`/api/matches/${matchId}/messages${query}`);
      if (!result.success) {
        if (!existing) toast.error(errorMessage(result));
        return;
      }
      const isNew = !existing || result.data.some((message) => !existing.some((item) => item.id === message.id));
      setMessagesByMatch((current) => ({ ...current, [matchId]: mergeMessages(current[matchId] ?? [], result.data) }));
      if (isNew && matchId === selectedIdRef.current) markRead(matchId);
    },
    [markRead],
  );

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) void loadMessages(selectedId);
  }, [selectedId, loadMessages]);

  usePolling(loadConversations, CONVERSATIONS_POLL_MS, true);
  usePolling(() => selectedId && loadMessages(selectedId), MESSAGES_POLL_MS, selectedId !== null);

  const selected = conversations?.find((conversation) => conversation.id === selectedId) ?? null;
  const messages = selectedId ? messagesByMatch[selectedId] : undefined;

  // On phones an open chat fills the screen: keep the page behind it from scrolling.
  useEffect(() => {
    if (!selectedId || !window.matchMedia("(max-width: 767px)").matches) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [selectedId]);

  // Keep the newest message in view.
  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [selectedId, messages?.length]);

  const totalUnread = conversations?.reduce((sum, conversation) => sum + conversation.unreadCount, 0) ?? 0;
  const searchTerm = search.trim().toLowerCase();
  const visibleConversations = (conversations ?? []).filter(
    (conversation) =>
      (filter === "all" || conversation.unreadCount > 0) &&
      (!searchTerm ||
        fullName(conversation.otherUser).toLowerCase().includes(searchTerm) ||
        conversation.plan.title.toLowerCase().includes(searchTerm)),
  );

  function handleSelect(id: string) {
    setSelectedId(id);
    setIsHeaderMenuOpen(false);
    setOpenPlanMenuId(null);
    setDraft("");
  }

  async function sendMessage(body: { kind: "TEXT"; text: string }) {
    if (!selected) return false;
    setIsSending(true);
    const result = await apiPost<ChatMessage>(`/api/matches/${selected.id}/messages`, body);
    setIsSending(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return false;
    }
    const message = result.data;
    setMessagesByMatch((current) => ({ ...current, [selected.id]: mergeMessages(current[selected.id] ?? [], [message]) }));
    setConversations((current) => {
      if (!current) return current;
      const updated = { ...selected, lastMessageAt: message.createdAt, lastMessagePreview: previewFor(message) };
      return [updated, ...current.filter((item) => item.id !== selected.id)];
    });
    return true;
  }

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selected || isSending) return;
    setDraft("");
    if (!(await sendMessage({ kind: "TEXT", text }))) setDraft(text);
  }

  async function handleCancelPlan(planId: string) {
    setOpenPlanMenuId(null);
    if (!window.confirm("Cancel this plan? Anyone waiting on it will be told it's off.")) return;
    const result = await apiDelete(`/api/plans/${planId}`);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setMessagesByMatch((current) =>
      Object.fromEntries(
        Object.entries(current).map(([matchId, list]) => [
          matchId,
          list.map((message) =>
            message.sharedPlan?.id === planId
              ? { ...message, sharedPlan: { ...message.sharedPlan, status: "CANCELLED" as const } }
              : message,
          ),
        ]),
      ),
    );
    toast.success("Plan cancelled");
  }

  function openReportModal() {
    setOpenPlanMenuId(null);
    setIsHeaderMenuOpen(false);
    setIsReportModalOpen(true);
  }

  function closeReportModal() {
    setIsReportModalOpen(false);
  }

  async function handleBlock() {
    setIsHeaderMenuOpen(false);
    if (!selected) return;
    const result = await apiPost("/api/blocks", { userId: selected.otherUser.id });
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    updateConversation(selected.id, (item) => ({ ...item, blockedByMe: true }));
    toast.success(`${fullName(selected.otherUser)} has been blocked`);
  }

  async function handleUnblock() {
    setIsHeaderMenuOpen(false);
    if (!selected) return;
    const result = await apiDelete(`/api/blocks/${selected.otherUser.id}`);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    updateConversation(selected.id, (item) => ({ ...item, blockedByMe: false }));
    toast.success(`${fullName(selected.otherUser)} has been unblocked`);
  }

  function handleViewProfile() {
    setIsHeaderMenuOpen(false);
    if (!selected) return;
    if (selected.otherUser.deleted) {
      toast("This account is no longer available");
      return;
    }
    router.push(`/users/${selected.otherUser.id}`);
  }

  if (conversations === null || !me) {
    return (
      <div className="w-full px-3 pb-6 sm:px-10 sm:pb-12 lg:px-16 xl:px-24">
        <ChatSkeleton />
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
        <h1 className="text-3xl font-semibold">Chat</h1>

        <div className="mt-10 flex min-h-[420px] items-center justify-center rounded-xl lg:min-h-[520px]">
          <div className="flex flex-col items-center text-center">
            <div className="relative flex h-40 w-48 items-center justify-center">
              {decorations.map(({ top, left, size, rotate, opacity, icon: Icon }, index) => (
                <Icon
                  key={index}
                  size={size}
                  style={{ position: "absolute", top, left, opacity, transform: `rotate(${rotate}deg)` }}
                  className="fill-[#ff5870] text-[#ff5870]"
                />
              ))}

              <div className="absolute inset-0 rounded-[60%_40%_55%_45%/55%_45%_60%_40%] bg-black/5 dark:bg-white/[0.06]" />

              <div className="absolute left-6 top-6 flex size-16 items-center justify-center rounded-full bg-[#ff5870] text-white shadow-lg">
                <MessageCircle size={24} />
              </div>
              <div className="absolute bottom-7 right-6 flex size-11 items-center justify-center rounded-full bg-white text-[#ff5870] shadow-lg">
                <Heart size={18} fill="currentColor" />
              </div>
            </div>

            <h2 className="mt-4 text-xl font-semibold">No active chats yet</h2>
            <p className="mt-2 max-w-sm text-sm text-black/60 dark:text-white/60">
              Send a request to join a plan and start chatting once your request is accepted.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="w-full px-3 pb-6 sm:px-10 sm:pb-12 lg:px-16 xl:px-24">
      <div
        className={`flex overflow-hidden bg-white dark:bg-[#0d0d0d] md:static md:z-auto md:h-[640px] md:min-h-0 md:rounded-xl md:border md:border-black/10 md:dark:border-white/10 ${
          selected
            ? "fixed inset-0 z-40 h-dvh"
            : "h-[calc(100dvh-9rem)] min-h-[420px] rounded-xl border border-black/10 dark:border-white/10"
        }`}
      >
        <aside
          className={`w-full shrink-0 flex-col border-black/10 md:flex md:max-w-[300px] md:border-r dark:border-white/10 ${
            selected ? "hidden" : "flex"
          }`}
        >
          <div className="p-4">
            <h2 className="text-lg font-semibold">Messages</h2>
            <label className="mt-3 flex h-10 items-center gap-2 rounded-lg border border-black/15 bg-black/[0.03] px-3 text-black/60 dark:border-white/15 dark:bg-white/5 dark:text-white/60">
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search"
                className="w-full bg-transparent text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60"
              />
            </label>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === "all"
                    ? "bg-[#ff5870] text-white"
                    : "border border-black/15 text-black/60 hover:border-black/30 dark:border-white/15 dark:text-white/60 dark:hover:border-white/30"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === "unread"
                    ? "bg-[#ff5870] text-white"
                    : "border border-black/15 text-black/60 hover:border-black/30 dark:border-white/15 dark:text-white/60 dark:hover:border-white/30"
                }`}
              >
                Unread {totalUnread}
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 pb-2">
            {visibleConversations.length === 0 && (
              <p className="px-2 py-6 text-center text-xs text-black/60 dark:text-white/60">No chats match.</p>
            )}
            {visibleConversations.map((conversation) => {
              const isActive = conversation.id === selectedId;
              const name = fullName(conversation.otherUser);
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => handleSelect(conversation.id)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors ${
                    isActive
                      ? "border-[#ff5870] bg-[#ff5870]/5"
                      : "border-transparent hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  <InitialAvatar
                    name={name}
                    photo={conversation.otherUser.avatar?.url}
                    gradient={gradientFor(conversation.otherUser.id)}
                    className="size-11 shrink-0 text-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1 text-sm font-semibold">
                        <span className="truncate">{name}</span>
                        {conversation.otherUser.verificationStatus === "VERIFIED" && (
                          <BadgeCheck size={13} className="shrink-0 text-[#ff5870]" />
                        )}
                      </span>
                      <span className="shrink-0 text-[11px] text-black/60 dark:text-white/60">
                        {listTime(conversation.lastMessageAt ?? conversation.createdAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-black/60 dark:text-white/60">
                        {conversation.lastMessagePreview ?? `Matched on ${conversation.plan.title}`}
                      </p>
                      {conversation.unreadCount > 0 && (
                        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-[#ff5870] text-[9px] font-semibold text-white">
                          {conversation.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-[11px] font-medium text-[#ff5870]">
                      {conversation.blockedByMe ? "Blocked · " : conversation.blockedMe ? "Blocked you · " : ""}
                      {conversation.isOrganizer ? "Your plan" : "Joined"} · {conversation.plan.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {selected ? (
          <section className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-black/10 p-3 sm:p-4 dark:border-white/10">
              <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  aria-label="Back to all chats"
                  onClick={() => setSelectedId(null)}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full text-black/60 hover:bg-black/5 md:hidden dark:text-white/60 dark:hover:bg-white/10"
                >
                  <ArrowLeft size={19} />
                </button>
                <InitialAvatar
                  name={fullName(selected.otherUser)}
                  photo={selected.otherUser.avatar?.url}
                  gradient={gradientFor(selected.otherUser.id)}
                  className="size-10 shrink-0 text-sm"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-sm font-semibold">
                    <span className="truncate">{fullName(selected.otherUser)}</span>
                    {selected.otherUser.verificationStatus === "VERIFIED" && (
                      <BadgeCheck size={13} className="shrink-0 text-[#ff5870]" />
                    )}
                  </div>
                  <p className="truncate text-xs text-black/60 dark:text-white/60">
                    {selected.plan.title} · {categories.label(selected.plan.category)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4 text-black/60 dark:text-white/60">
                <div ref={headerMenuRef} className="relative">
                  <button
                    type="button"
                    aria-label="More options"
                    onClick={() => setIsHeaderMenuOpen((open) => !open)}
                    className="hover:text-black dark:hover:text-white"
                  >
                    <MoreVertical size={18} />
                  </button>
                  {isHeaderMenuOpen && (
                    <div className="absolute right-0 top-full z-20 mt-2 w-44 overflow-hidden rounded-lg border border-black/10 bg-white py-1 text-left shadow-xl dark:border-white/15 dark:bg-[#1c1c1c]">
                      <button
                        type="button"
                        onClick={selected.blockedByMe ? handleUnblock : handleBlock}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-black/80 hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/5"
                      >
                        <Ban size={14} /> {selected.blockedByMe ? "Unblock" : "Block"}
                      </button>
                      <button
                        type="button"
                        onClick={openReportModal}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-black/80 hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/5"
                      >
                        <Flag size={14} /> Report
                      </button>
                      <button
                        type="button"
                        onClick={handleViewProfile}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-black/80 hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/5"
                      >
                        <UserRound size={14} /> View profile
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <PlanBanner conversation={selected} categoryLabel={categories.label(selected.plan.category)} />

            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-3 sm:p-4">
              {messages === undefined && <MessagesSkeleton />}
              {messages?.length === 0 && (
                <p className="py-10 text-center text-sm text-black/60 dark:text-white/60">
                  {selected.isOrganizer
                    ? `You accepted ${selected.otherUser.firstName}'s request to join ${selected.plan.title}. Say hi!`
                    : `${selected.otherUser.firstName} accepted your request to join ${selected.plan.title}. Say hi!`}
                </p>
              )}

              {messages?.map((message, index) => {
                const isMe = message.senderId === me.id;
                const day = dayLabel(message.createdAt);
                const showDay = index === 0 || dayLabel(messages[index - 1].createdAt) !== day;
                const plan = message.sharedPlan;
                const canReport = !isMe;
                const canCancel = isMe && plan?.organizerId === me.id && plan.status === "ACTIVE";
                return (
                  <div key={message.id} className="space-y-4">
                  {showDay && (
                    <div className="flex justify-center">
                      <span className="rounded-full bg-black/5 px-3 py-1 text-xs text-black/60 dark:bg-white/10 dark:text-white/60">
                        {day}
                      </span>
                    </div>
                  )}
                  <div className={`flex items-end gap-2 ${isMe ? "justify-end" : "justify-start"}`}>
                    {!isMe && (
                      <InitialAvatar
                        name={fullName(selected.otherUser)}
                        photo={selected.otherUser.avatar?.url}
                        gradient={gradientFor(selected.otherUser.id)}
                        className="size-8 shrink-0 text-xs"
                      />
                    )}

                    {message.kind === "TEXT" || !plan ? (
                      <div className={`flex min-w-0 max-w-[80%] flex-col sm:max-w-sm ${isMe ? "items-end" : "items-start"}`}>
                        <div
                          className={`max-w-full rounded-2xl px-4 py-2.5 text-sm break-words ${
                            isMe
                              ? "rounded-br-sm bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white"
                              : "rounded-bl-sm bg-black/5 text-black dark:bg-white/10 dark:text-white"
                          }`}
                        >
                          {message.kind === "PLAN" ? "This plan is no longer available." : message.text}
                        </div>
                        <span className="mt-1 flex items-center gap-1 text-[11px] text-black/60 dark:text-white/60">
                          {formatTime(message.createdAt)}
                          {isMe && <CheckCheck size={12} className="text-[#ff5870]" />}
                        </span>
                      </div>
                    ) : (
                      <div className={`flex min-w-0 max-w-[80%] flex-col sm:max-w-sm ${isMe ? "items-end" : "items-start"}`}>
                        <p className="mb-1 flex items-center gap-1 text-[11px] text-black/60 dark:text-white/60">
                          <Lock size={11} /> Unlocked plan details
                        </p>
                        <div className="w-72 max-w-full rounded-xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-[#151515]">
                          <div className="flex gap-3">
                            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg">
                              <Image
                                src={plan.photos[0]?.url ?? FALLBACK_PLAN_IMAGE}
                                alt={plan.title}
                                fill
                                sizes="64px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold">{plan.title}</p>
                                  <p className="text-[11px] text-black/60 dark:text-white/60">Plan Name</p>
                                </div>
                                {(canReport || canCancel) && (
                                <div ref={openPlanMenuId === message.id ? planMenuRef : undefined} className="relative shrink-0">
                                  <button
                                    type="button"
                                    aria-label="Plan options"
                                    onClick={() => setOpenPlanMenuId((current) => (current === message.id ? null : message.id))}
                                    className="text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
                                  >
                                    <MoreVertical size={16} />
                                  </button>
                                  {openPlanMenuId === message.id && (
                                    <div className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-lg border border-black/10 bg-white py-1 text-left shadow-xl dark:border-white/15 dark:bg-[#1c1c1c]">
                                      {canReport && (
                                        <button
                                          type="button"
                                          onClick={openReportModal}
                                          className="flex w-full items-center gap-2 px-3 py-2 text-xs text-black/80 hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/5"
                                        >
                                          <Flag size={13} /> Report User
                                        </button>
                                      )}
                                      {canCancel && (
                                        <button
                                          type="button"
                                          onClick={() => handleCancelPlan(plan.id)}
                                          className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#ff5870] hover:bg-black/5 dark:hover:bg-white/5"
                                        >
                                          <Ban size={13} /> Cancel Plan
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 space-y-2 border-t border-black/10 pt-3 text-xs dark:border-white/10">
                            <div>
                              <p className="text-black/60 dark:text-white/60">Date/Time</p>
                              <p className="mt-0.5 font-medium">{formatPlanDateTime(plan.startsAt)}</p>
                            </div>
                            <div>
                              <p className="text-black/60 dark:text-white/60">Unlocked Venue Address</p>
                              <p className="mt-0.5 flex items-start gap-1 text-black/60 dark:text-white/60">
                                <MapPin size={12} className="mt-0.5 shrink-0" />
                                {[plan.venueName, plan.venueAddress, plan.city].filter(Boolean).join(", ")}
                              </p>
                            </div>
                          </div>

                          {plan.status === "CANCELLED" && (
                            <p className="mt-3 rounded-md bg-[#ff5870]/10 py-1 text-center text-[11px] font-semibold text-[#ff5870]">
                              Plan cancelled
                            </p>
                          )}
                        </div>
                        <span className="mt-1 flex items-center gap-1 text-[11px] text-black/60 dark:text-white/60">
                          {formatTime(message.createdAt)}
                          {isMe && <CheckCheck size={12} className="text-[#ff5870]" />}
                        </span>
                      </div>
                    )}

                    {isMe && (
                      <InitialAvatar
                        name={me.firstName || "You"}
                        photo={me.avatar?.url}
                        gradient="from-[#6a5cff] to-[#3d2b9e]"
                        className="size-8 shrink-0 text-xs"
                      />
                    )}
                  </div>
                  </div>
                );
              })}
            </div>

            {selected.otherUser.deleted ? (
              <p className="border-t border-black/10 p-4 text-sm text-black/60 dark:border-white/10 dark:text-white/60">
                This account is no longer available.
              </p>
            ) : selected.blockedMe ? (
              <p className="flex items-center gap-2 border-t border-black/10 p-4 text-sm text-black/60 dark:border-white/10 dark:text-white/60">
                <Ban size={15} className="shrink-0 text-[#ff5870]" />
                {selected.otherUser.firstName} has blocked you. You can still read this chat, but you can&apos;t reply.
              </p>
            ) : selected.blockedByMe ? (
              <div className="flex items-center justify-between gap-3 border-t border-black/10 p-4 dark:border-white/10">
                <p className="text-sm text-black/60 dark:text-white/60">
                  You&apos;ve blocked {fullName(selected.otherUser)}. Unblock to send messages again.
                </p>
                <button
                  type="button"
                  onClick={handleUnblock}
                  className="shrink-0 rounded-full border border-black/20 px-4 py-2 text-sm font-semibold text-black hover:bg-black/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
                >
                  Unblock
                </button>
              </div>
            ) : (
            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-black/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-3 sm:p-4 dark:border-white/10">
              <div className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-black/15 px-4 dark:border-white/15">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Type a Message..."
                  maxLength={2000}
                  className="w-full bg-transparent text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60"
                />
                <div ref={emojiMenuRef} className="relative flex">
                  <button
                    type="button"
                    aria-label="Emoji"
                    onClick={() => setIsEmojiOpen((open) => !open)}
                    className="text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
                  >
                    <Smile size={18} />
                  </button>
                  {isEmojiOpen && (
                    <div className="absolute bottom-full right-0 z-10 mb-3 grid w-52 grid-cols-8 gap-1 rounded-lg border border-black/10 bg-white p-2 shadow-xl dark:border-white/15 dark:bg-[#1c1c1c]">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          aria-label={`Insert ${emoji}`}
                          onClick={() => setDraft((current) => `${current}${emoji}`.slice(0, 2000))}
                          className="flex size-6 items-center justify-center rounded text-base hover:bg-black/5 dark:hover:bg-white/10"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={isSending || !draft.trim()}
                aria-label="Send"
                className="flex h-11 shrink-0 items-center gap-2 disabled:opacity-60 rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-3.5 sm:px-5 text-sm font-semibold text-white hover:opacity-90"
              >
                <span className="hidden sm:inline">Send</span>
                <Send size={15} />
              </button>
            </form>
            )}
          </section>
        ) : (
          <div className="hidden flex-1 items-center justify-center text-sm md:flex text-black/60 dark:text-white/60">
            Select a conversation to start chatting.
          </div>
        )}
      </div>
    </div>

    {isReportModalOpen && selected && (
      <ReportUserModal
        user={selected.otherUser}
        matchId={selected.id}
        onClose={closeReportModal}
        onReported={() => {
          updateConversation(selected.id, (item) => ({ ...item, blockedByMe: true }));
          setIsReportModalOpen(false);
        }}
      />
    )}
    </>
  );
}

/** Pinned at the top of a chat: which plan this match is for, and who accepted whom. */
function PlanBanner({ conversation, categoryLabel }: { conversation: Conversation; categoryLabel: string }) {
  const { plan, isOrganizer, otherUser } = conversation;
  // Read the clock once per banner, not on every render.
  const [now] = useState(() => Date.now());
  const isPast = new Date(plan.startsAt).getTime() < now;
  const state =
    plan.status === "CANCELLED"
      ? "Cancelled"
      : plan.status === "COMPLETED" || isPast
        ? "Finished"
        : null;
  return (
    <Link
      href={`/plan/my-plan/${plan.id}`}
      className="flex items-center gap-3 border-b border-black/10 bg-[#ff5870]/5 px-3 py-2.5 transition-colors hover:bg-[#ff5870]/10 sm:px-4 dark:border-white/10"
    >
      <div className="relative size-11 shrink-0 overflow-hidden rounded-lg">
        <Image src={plan.photos[0]?.url ?? FALLBACK_PLAN_IMAGE} alt="" fill sizes="44px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#ff5870]">
          {isOrganizer ? `You accepted ${otherUser.firstName} for your plan` : `${otherUser.firstName} accepted you`}
        </p>
        <p className="truncate text-sm font-semibold">{plan.title}</p>
        <p className="truncate text-xs text-black/60 dark:text-white/60">
          {formatPlanDateTime(plan.startsAt)} · {plan.city} · {categoryLabel}
        </p>
      </div>
      {state && (
        <span className="shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold text-black/60 dark:bg-white/10 dark:text-white/60">
          {state}
        </span>
      )}
      <ChevronRight size={18} className="shrink-0 text-black/40 dark:text-white/40" />
    </Link>
  );
}

function InitialAvatar({
  name,
  photo,
  gradient,
  className = "",
}: {
  name: string;
  photo?: string | null;
  gradient: string;
  className?: string;
}) {
  if (photo) {
    return (
      <div className={`relative overflow-hidden rounded-full border-2 border-black/10 dark:border-white/20 ${className}`}>
        <Image src={photo} alt={name} fill sizes="48px" className="object-cover" />
      </div>
    );
  }
  return (
    <div
      className={`flex items-center justify-center rounded-full border-2 border-black/10 bg-gradient-to-br font-semibold text-white dark:border-white/20 ${gradient} ${className}`}
    >
      {name.charAt(0)}
    </div>
  );
}

/** Stands in for the chat while the conversations load: the list on the left, a thread on the right. */
function ChatSkeleton() {
  return (
    <SkeletonRegion
      label="Loading chats"
      className="flex h-[calc(100dvh-9rem)] min-h-[420px] overflow-hidden rounded-xl border border-black/10 bg-white md:h-[640px] dark:border-white/10 dark:bg-[#0d0d0d]"
    >
      <div className="flex w-full shrink-0 flex-col border-black/10 md:max-w-[300px] md:border-r dark:border-white/10">
        <div className="p-4">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="mt-3 h-10 w-full rounded-lg" />
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-7 w-12 rounded-full" />
            <Skeleton className="h-7 w-16 rounded-full" />
            <Skeleton className="h-7 w-14 rounded-full" />
          </div>
        </div>
        <div className="space-y-1 px-2">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex items-center gap-3 rounded-lg p-2">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex justify-between gap-3">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="h-3 w-40 max-w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden flex-1 flex-col md:flex">
        <div className="flex items-center gap-3 border-b border-black/10 p-4 dark:border-white/10">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <div className="flex-1 p-4">
          <MessagesSkeleton />
        </div>
        <div className="border-t border-black/10 p-4 dark:border-white/10">
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** Message bubbles on both sides while a thread loads. */
function MessagesSkeleton() {
  const bubbles = [
    { mine: false, width: "w-48" },
    { mine: true, width: "w-56" },
    { mine: false, width: "w-36" },
    { mine: true, width: "w-44" },
    { mine: false, width: "w-60" },
  ];
  return (
    <SkeletonRegion label="Loading messages" className="space-y-4">
      {bubbles.map(({ mine, width }, index) => (
        <div key={index} className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
          {!mine && <Skeleton className="size-8 shrink-0 rounded-full" />}
          <Skeleton className={`h-10 max-w-[70%] rounded-2xl ${width}`} />
        </div>
      ))}
    </SkeletonRegion>
  );
}
