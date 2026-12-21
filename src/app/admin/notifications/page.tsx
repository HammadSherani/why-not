"use client";

import { Suspense, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Bell, CalendarDays, Eye, EyeOff, MailOpen, Megaphone, Send } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminModal, AdminSearch, AdminSelect, AdminTabs, adminButton } from "@/components/admin/controls";
import { ListPageFallback, ListTable, ListToolbar, PersonCell, SummaryTiles, cell, tableRow } from "@/components/admin/table";
import { AdminCard, StatusPill, WITHIN_OPTIONS, formatDateTime } from "@/components/admin/ui";
import NotificationIcon from "@/components/notifications/NotificationIcon";
import { useAdminList } from "@/hooks/use-admin-list";
import { apiPost, errorMessage } from "@/lib/api-client";
import type {
  AdminAnnouncementAudience,
  AdminNotificationFilter,
  AdminNotificationRead,
  AdminNotificationsPage as NotificationsPage,
  NotificationType,
} from "@/types";

const TABS: { value: AdminNotificationFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ANNOUNCEMENT", label: "Announcements" },
  { value: "KYC", label: "KYC" },
  { value: "PLANS", label: "Requests & matches" },
];
const READ: { value: AdminNotificationRead; label: string }[] = [
  { value: "ANY", label: "Any" },
  { value: "READ", label: "Read" },
  { value: "UNREAD", label: "Unread" },
];
const FILTERS = { filter: TABS, read: READ, within: WITHIN_OPTIONS };

const TYPE_LABEL: Record<NotificationType, string> = {
  KYC_APPROVED: "KYC approved",
  KYC_REJECTED: "KYC rejected",
  REQUEST_RECEIVED: "Join request",
  REQUEST_ACCEPTED: "Match accepted",
  REQUEST_DECLINED: "Request declined",
  ANNOUNCEMENT: "Announcement",
  ACCOUNT_WARNING: "Warning",
};

const AUDIENCES: { value: AdminAnnouncementAudience; label: string; hint: string }[] = [
  { value: "ALL", label: "All active users", hint: "Every active member" },
  { value: "VERIFIED", label: "Verified only", hint: "KYC-approved members" },
  { value: "PENDING_KYC", label: "Waiting on KYC", hint: "Unverified / pending members" },
];

const TITLE_MAX = 80;
const BODY_MAX = 300;
const LINK_MAX = 200;

export default function AdminNotificationsPage() {
  const [sendOpen, setSendOpen] = useState(false);
  // A new key reloads the list after sending.
  const [sentCount, setSentCount] = useState(0);
  return (
    <>
      <AdminPageHeader
        title="Notifications"
        description="Everything sent to members: announcements, KYC decisions and plan updates."
        actions={
          <button type="button" onClick={() => setSendOpen(true)} className={adminButton.primary}>
            <Megaphone size={15} /> Send notification
          </button>
        }
      />
      <Suspense fallback={<ListPageFallback />}>
        <NotificationsTable key={sentCount} />
      </Suspense>
      {sendOpen && (
        <SendAnnouncementModal
          onClose={() => setSendOpen(false)}
          onSent={() => {
            setSendOpen(false);
            setSentCount((count) => count + 1);
          }}
        />
      )}
    </>
  );
}

function NotificationsTable() {
  const list = useAdminList<NotificationsPage, typeof FILTERS>("/api/admin/notifications", FILTERS);
  const { data, values } = list;

  return (
    <>
      <SummaryTiles
        tiles={[
          { label: "Total sent", icon: Bell, tone: "coral", value: data?.counts.ALL },
          { label: "Read", icon: MailOpen, tone: "green", value: data?.readCount },
          { label: "Unread", icon: EyeOff, tone: "blue", value: data ? data.counts.ALL - data.readCount : undefined },
          { label: "Announcements", icon: Megaphone, tone: "gray", value: data?.counts.ANNOUNCEMENT },
        ]}
      />

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter notifications"
            tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={values.filter}
            onChange={(value) => list.setFilter("filter", value)}
          />
        </div>
        <ListToolbar
          search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by title, message, recipient or email" />}
          onReset={list.isFiltered ? list.reset : undefined}
        >
          <AdminSelect label="Status" icon={Eye} value={values.read} options={READ} onChange={(value) => list.setFilter("read", value)} />
          <AdminSelect
            label="Sent"
            icon={CalendarDays}
            value={values.within}
            options={WITHIN_OPTIONS}
            onChange={(value) => list.setFilter("within", value)}
          />
        </ListToolbar>

        <ListTable
          list={list}
          minWidth="min-w-[820px]"
          columns={[
            { label: "Type" },
            { label: "Recipient" },
            { label: "Notification" },
            { label: "Status" },
            { label: "Sent", className: "text-right" },
          ]}
          empty={{
            icon: Bell,
            title: "No notifications sent yet",
            description: "Announcements and system notifications appear here.",
            filteredTitle: "No notifications match these filters",
          }}
        >
          {data?.items.map((item) => (
            <tr key={item.id} className={tableRow}>
              <td className={`whitespace-nowrap ${cell}`}>
                <span className="flex items-center gap-2.5">
                  <NotificationIcon type={item.type} size={32} />
                  <span className="font-medium">{TYPE_LABEL[item.type]}</span>
                </span>
              </td>
              <td className={cell}>
                <PersonCell person={item.recipient} detail={item.recipient.email} />
              </td>
              <td className={`max-w-[340px] ${cell}`} title={item.link ? `Opens ${item.link}` : undefined}>
                <p className="truncate font-medium">{item.title}</p>
                <p className="mt-0.5 line-clamp-2 break-words text-xs text-black/60 dark:text-white/60">{item.body}</p>
              </td>
              <td className={cell}>
                {item.readAt ? <StatusPill tone="green">Read</StatusPill> : <StatusPill tone="blue">Unread</StatusPill>}
              </td>
              <td className={`whitespace-nowrap text-right text-black/60 dark:text-white/60 ${cell}`}>{formatDateTime(item.createdAt)}</td>
            </tr>
          ))}
        </ListTable>
      </AdminCard>
    </>
  );
}

function SendAnnouncementModal({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [audience, setAudience] = useState<AdminAnnouncementAudience>("ALL");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [tried, setTried] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const trimmedLink = link.trim();
  const titleError = trimmedTitle.length < 2 ? "Add a title (at least 2 characters)" : trimmedTitle.length > TITLE_MAX ? `Keep under ${TITLE_MAX} characters` : null;
  const bodyError = trimmedBody.length < 5 ? "Add a message (at least 5 characters)" : trimmedBody.length > BODY_MAX ? `Keep under ${BODY_MAX} characters` : null;
  const linkError = trimmedLink && !trimmedLink.startsWith("/") ? "Internal link must start with / (e.g. /discover)" : trimmedLink.length > LINK_MAX ? `Keep under ${LINK_MAX} characters` : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (titleError || bodyError || linkError) return;

    setIsSending(true);
    const result = await apiPost<{ sent: number; sentAt: string }>("/api/admin/notifications", {
      audience,
      title: trimmedTitle,
      body: trimmedBody,
      link: trimmedLink || undefined,
    });
    setIsSending(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    if (result.data.sent === 0) {
      toast("No active users matched this audience");
      return;
    }
    toast.success(`Notification sent to ${result.data.sent} user${result.data.sent === 1 ? "" : "s"}`);
    onSent();
  }

  return (
    <AdminModal
      title="Send notification"
      description="Delivered to the in-app notification bell and browser push (when enabled)."
      onClose={onClose}
      busy={isSending}
      width="max-w-lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={isSending} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="send-notification-form" disabled={isSending} className={adminButton.primary}>
            <Send size={14} />
            {isSending ? "Sending..." : "Send notification"}
          </button>
        </>
      }
    >
      <form id="send-notification-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <span className="block text-[13px] font-medium">Audience</span>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {AUDIENCES.map((option) => {
              const selected = audience === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setAudience(option.value)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    selected
                      ? "border-[#ff5870] bg-[#ff5870]/[0.08]"
                      : "border-black/10 hover:border-black/25 dark:border-white/15 dark:hover:border-white/30"
                  }`}
                >
                  <p className="text-[12px] font-semibold">{option.label}</p>
                  <p className="mt-0.5 text-[11px] text-black/60 dark:text-white/60">{option.hint}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="announcement-title" className="block text-[13px] font-medium">
            Title
          </label>
          <input
            id="announcement-title"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={TITLE_MAX + 20}
            placeholder="e.g. Weekend meetup plans are live!"
            aria-invalid={tried && !!titleError}
            className={`mt-1.5 h-10 w-full rounded-lg border bg-transparent px-3 text-[13px] outline-none focus:border-[#ff5870] ${
              tried && titleError ? "border-[#ff5870]" : "border-black/15 dark:border-white/15"
            }`}
          />
          <div className="mt-1 flex justify-between text-[11px]">
            <span className="text-[#e5364f]">{tried && titleError}</span>
            <span className="text-black/60 dark:text-white/60">
              {trimmedTitle.length} / {TITLE_MAX}
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="announcement-body" className="block text-[13px] font-medium">
            Message
          </label>
          <textarea
            id="announcement-body"
            rows={3}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={BODY_MAX + 30}
            placeholder="Write a short, clear update for members..."
            aria-invalid={tried && !!bodyError}
            className={`mt-1.5 w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-[13px] outline-none focus:border-[#ff5870] ${
              tried && bodyError ? "border-[#ff5870]" : "border-black/15 dark:border-white/15"
            }`}
          />
          <div className="mt-1 flex justify-between text-[11px]">
            <span className="text-[#e5364f]">{tried && bodyError}</span>
            <span className="text-black/60 dark:text-white/60">
              {trimmedBody.length} / {BODY_MAX}
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="announcement-link" className="block text-[13px] font-medium">
            Target link <span className="font-normal text-black/60 dark:text-white/60">(optional, defaults to /notifications)</span>
          </label>
          <input
            id="announcement-link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            maxLength={LINK_MAX}
            placeholder="/discover"
            aria-invalid={tried && !!linkError}
            className={`mt-1.5 h-10 w-full rounded-lg border bg-transparent px-3 text-[13px] outline-none focus:border-[#ff5870] ${
              tried && linkError ? "border-[#ff5870]" : "border-black/15 dark:border-white/15"
            }`}
          />
          {tried && linkError && <p className="mt-1 text-[11px] text-[#e5364f]">{linkError}</p>}
        </div>

        <div className="rounded-xl border border-black/[0.07] bg-black/[0.02] p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-black/60 dark:text-white/60">Preview</p>
          <div className="flex items-start gap-3">
            <NotificationIcon type="ANNOUNCEMENT" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{trimmedTitle || "Notification title"}</p>
              <p className="mt-0.5 break-words text-xs text-black/65 dark:text-white/65">
                {trimmedBody || "Your notification message will appear here."}
              </p>
            </div>
          </div>
        </div>
      </form>
    </AdminModal>
  );
}
