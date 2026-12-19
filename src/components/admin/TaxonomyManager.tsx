"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Info, Pencil, Plus, Search, Trash2 } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import DynamicIcon from "@/components/ui/DynamicIcon";
import { AdminEmpty, AdminMenu, AdminModal, AdminSearch, AdminTabs, adminButton, type MenuAction } from "@/components/admin/controls";
import { AdminCard, StatusPill } from "@/components/admin/ui";
import { clearTaxonomyCache } from "@/hooks/use-taxonomy";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api-client";
import IconPicker from "@/components/admin/IconPicker";
import { iconFor } from "@/lib/icon-for";
import { DEFAULT_ICON } from "@/lib/icons";
import { TAXONOMY_NAME_MAX, taxonomyNameError, type TaxonomyOption } from "@/lib/taxonomy";
import type { AdminTaxonomyItem } from "@/types";

type Filter = "ALL" | "SHOWN" | "HIDDEN";

interface Copy {
  /** URL segment of /api/admin/<path> and /api/<path>. */
  path: "categories";
  title: string;
  description: string;
  singular: string;
  /** "used by 3 plans" */
  usageUnit: string;
  emptyHint: string;
}

/**
 * Admin list for plan categories: add, rename, change icon, reorder, turn off and delete when unused.
 * Updates optimistically so toggles and reordering feel instantaneous.
 */
export default function TaxonomyManager({ copy }: { copy: Copy }) {
  const [items, setItems] = useState<AdminTaxonomyItem[] | null>(null);
  const [editing, setEditing] = useState<AdminTaxonomyItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminTaxonomyItem | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<AdminTaxonomyItem[]>(`/api/admin/${copy.path}`);
    if (result.success) setItems(result.data);
    else {
      setItems([]);
      toast.error(errorMessage(result));
    }
  }, [copy.path]);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function markPending(id: string, on: boolean) {
    setPendingIds((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** Flips active/inactive immediately in UI and rolls back only if the server rejects it. */
  async function toggleActive(item: AdminTaxonomyItem) {
    const nextActive = !item.active;
    setItems((current) =>
      current?.map((row) => (row.id === item.id ? { ...row, active: nextActive } : row)) ?? null
    );
    markPending(item.id, true);

    const result = await apiPatch<TaxonomyOption>(`/api/admin/${copy.path}/${item.id}`, { active: nextActive });
    markPending(item.id, false);

    if (!result.success) {
      setItems((current) =>
        current?.map((row) => (row.id === item.id ? { ...row, active: item.active } : row)) ?? null
      );
      toast.error(errorMessage(result));
      return;
    }

    clearTaxonomyCache(copy.path);
    toast.success(nextActive ? `${item.name} is shown to users` : `${item.name} is hidden from users`, {
      id: `toggle-${item.id}`,
    });
  }

  /** Swaps immediately in UI and rolls back only if the server fails. */
  async function moveItem(item: AdminTaxonomyItem, direction: "up" | "down") {
    if (!items) return;
    const index = items.findIndex((row) => row.id === item.id);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index === -1 || target < 0 || target >= items.length) return;

    const snapshot = items;
    const reordered = [...items];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setItems(reordered);
    markPending(item.id, true);

    const result = await apiPost(`/api/admin/${copy.path}/${item.id}/move`, { direction });
    markPending(item.id, false);

    if (!result.success) {
      setItems(snapshot);
      toast.error(errorMessage(result));
      return;
    }
    clearTaxonomyCache(copy.path);
  }

  async function confirmDelete(item: AdminTaxonomyItem) {
    setIsDeleting(true);
    const result = await apiDelete(`/api/admin/${copy.path}/${item.id}`);
    setIsDeleting(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setDeleting(null);
    setItems((current) => current?.filter((row) => row.id !== item.id) ?? null);
    clearTaxonomyCache(copy.path);
    toast.success(`${item.name} deleted`);
  }

  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");
  const activeCount = items?.filter((item) => item.active).length ?? 0;
  const needle = search.trim().toLowerCase();
  const visible =
    items?.filter(
      (item) =>
        (filter === "ALL" || (filter === "SHOWN") === item.active) && (!needle || item.name.toLowerCase().includes(needle))
    ) ?? [];
  // Moving swaps with the neighbour in the full list, so reordering only makes sense unfiltered.
  const canReorder = filter === "ALL" && !needle;

  return (
    <>
      <AdminPageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <button type="button" onClick={() => setEditing("new")} className={adminButton.primary}>
            <Plus size={15} /> Add {copy.singular}
          </button>
        }
      />

      <AdminCard className="overflow-hidden">
        {items === null ? (
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="size-10 shrink-0 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/10" />
                <div className="flex-1 space-y-2">
                  <span className="block h-3.5 w-32 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
                  <span className="block h-3 w-20 animate-pulse rounded bg-black/[0.04] dark:bg-white/[0.06]" />
                </div>
                <span className="hidden h-6 w-14 animate-pulse rounded-full bg-black/[0.05] dark:bg-white/[0.08] sm:block" />
                <span className="h-5 w-9 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/10" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <AdminEmpty
            icon={<Plus size={22} />}
            title={`No ${copy.title.toLowerCase()} yet`}
            description={copy.emptyHint}
          />
        ) : (
          <>
            <div className="px-4 pt-3 sm:px-5">
              <AdminTabs
                label={`Filter ${copy.title.toLowerCase()}`}
                value={filter}
                onChange={setFilter}
                tabs={[
                  { value: "ALL", label: "All", count: items.length },
                  { value: "SHOWN", label: "Shown to users", count: activeCount },
                  { value: "HIDDEN", label: "Hidden", count: items.length - activeCount },
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
              <div className="w-full sm:w-80">
                <AdminSearch value={search} onChange={setSearch} placeholder={`Search ${copy.title.toLowerCase()}`} />
              </div>
              <p className="flex items-center gap-1.5 text-xs text-black/45 dark:text-white/45">
                <Info size={13} />
                {canReorder ? "Use the arrows to set the order users see." : "Clear the filter and search to reorder."}
              </p>
            </div>

            {visible.length === 0 ? (
              <AdminEmpty icon={<Search size={22} />} title="Nothing matches" description="Try another name or filter." />
            ) : (
              <ul className="border-t border-black/[0.06] dark:border-white/10">
                {visible.map((item) => {
                  const index = items.indexOf(item);
                  const Icon = iconFor(item.icon);
                  const rowPending = pendingIds.has(item.id);
                  const actions: MenuAction[] = [
                    { label: "Edit name & icon", icon: Pencil, onSelect: () => setEditing(item) },
                    item.usage > 0
                      ? { label: "Delete (in use — hide it instead)", icon: Trash2, disabled: true, onSelect: () => {} }
                      : { label: "Delete", icon: Trash2, danger: true, onSelect: () => setDeleting(item) },
                  ];
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 border-b border-black/[0.05] px-4 py-3 transition-colors last:border-0 hover:bg-black/[0.015] dark:border-white/[0.06] dark:hover:bg-white/[0.02] sm:px-5"
                    >
                      {canReorder && (
                        <div className="flex flex-col">
                          <button
                            type="button"
                            aria-label={`Move ${item.name} up`}
                            disabled={rowPending || index === 0}
                            onClick={() => void moveItem(item, "up")}
                            className="flex size-5 items-center justify-center rounded text-black/40 transition-colors hover:bg-black/5 hover:text-black disabled:opacity-25 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${item.name} down`}
                            disabled={rowPending || index === items.length - 1}
                            onClick={() => void moveItem(item, "down")}
                            className="flex size-5 items-center justify-center rounded text-black/40 transition-colors hover:bg-black/5 hover:text-black disabled:opacity-25 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      )}

                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                          item.active ? "bg-[#ff5870]/10 text-[#ff5870]" : "bg-black/[0.05] text-black/35 dark:bg-white/10 dark:text-white/35"
                        }`}
                      >
                        <Icon size={18} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[13px] font-medium transition-colors duration-200 ${item.active ? "" : "text-black/45 dark:text-white/45"}`}>
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-black/45 dark:text-white/45">
                          {item.usage === 0 ? "Not used yet" : `Used by ${item.usage} ${copy.usageUnit}${item.usage === 1 ? "" : "s"}`}
                        </p>
                      </div>

                      <span className="hidden sm:block">
                        <StatusPill tone={item.active ? "green" : "gray"}>{item.active ? "Shown" : "Hidden"}</StatusPill>
                      </span>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.active}
                        aria-label={`Show ${item.name} to users`}
                        title={item.active ? "Hide from users" : "Show to users"}
                        disabled={rowPending}
                        onClick={() => void toggleActive(item)}
                        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-75 ${
                          item.active ? "bg-[#ff5870]" : "bg-black/20 dark:bg-white/20"
                        }`}
                      >
                        <span
                          className={`absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow transition-transform duration-200 ${
                            item.active ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>

                      <AdminMenu label={`Actions for ${item.name}`} actions={actions} />
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </AdminCard>

      {editing && (
        <EditModal
          copy={copy}
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved, message) => {
            setEditing(null);
            clearTaxonomyCache(copy.path);
            setItems((current) => {
              if (!current) return current;
              const exists = current.some((row) => row.id === saved.id);
              if (exists) {
                return current.map((row) => (row.id === saved.id ? { ...row, ...saved } : row));
              }
              return [...current, { ...saved, sortOrder: current.length, usage: 0 }];
            });
            toast.success(message);
          }}
        />
      )}

      {deleting && (
        <AdminModal
          title={`Delete ${deleting.name}?`}
          description="It isn't used anywhere, so it can be removed for good."
          onClose={() => setDeleting(null)}
          busy={isDeleting}
          footer={
            <>
              <button type="button" onClick={() => setDeleting(null)} disabled={isDeleting} className={adminButton.secondary}>
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void confirmDelete(deleting)}
                className={adminButton.destructive}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </>
          }
        >
          <p className="text-[13px] text-black/60 dark:text-white/60">This can&apos;t be undone.</p>
        </AdminModal>
      )}
    </>
  );
}

function EditModal({
  copy,
  item,
  onClose,
  onSaved,
}: {
  copy: Copy;
  item: AdminTaxonomyItem | null;
  onClose: () => void;
  onSaved: (saved: TaxonomyOption, message: string) => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [icon, setIcon] = useState(item?.icon ?? DEFAULT_ICON);
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameError = taxonomyNameError(name) ?? serverError;
  const unchanged = item !== null && item.name === name.trim() && item.icon === icon;

  async function save() {
    setTried(true);
    if (taxonomyNameError(name)) return;
    if (unchanged) {
      onClose();
      return;
    }
    setBusy(true);
    const body = { name: name.trim(), icon };
    const result = item
      ? await apiPatch<TaxonomyOption>(`/api/admin/${copy.path}/${item.id}`, body)
      : await apiPost<TaxonomyOption>(`/api/admin/${copy.path}`, body);
    setBusy(false);
    if (!result.success) {
      if (result.code === "NAME_TAKEN") setServerError(result.error);
      else toast.error(errorMessage(result));
      return;
    }
    onSaved(result.data, item ? `${body.name} updated` : `${body.name} added`);
  }

  return (
    <AdminModal
      title={item ? `Edit ${copy.singular}` : `Add ${copy.singular}`}
      onClose={onClose}
      busy={busy}
      width="max-w-lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void save()} disabled={busy} className={adminButton.primary}>
            {busy ? "Saving..." : item ? "Save changes" : `Add ${copy.singular}`}
          </button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        noValidate
      >
        <label htmlFor="taxonomy-name" className="block text-[13px] font-medium">
          Name
        </label>
        <input
          id="taxonomy-name"
          autoFocus
          value={name}
          maxLength={TAXONOMY_NAME_MAX + 10}
          onChange={(event) => {
            setName(event.target.value);
            setServerError(null);
          }}
          placeholder="e.g. Board games"
          aria-invalid={tried && !!nameError}
          className={`mt-1.5 h-10 w-full rounded-lg border bg-transparent px-3 text-[13px] outline-none focus:border-[#ff5870] ${
            tried && nameError ? "border-[#ff5870]" : "border-black/15 dark:border-white/15"
          }`}
        />
        <div className="mt-1 flex justify-between text-[11px]">
          <span className="text-[#e5364f]">{tried && nameError}</span>
          <span className="text-black/40 dark:text-white/40">
            {name.trim().length} / {TAXONOMY_NAME_MAX}
          </span>
        </div>
      </form>

      <div className="mt-3">
        <IconPicker value={icon} onChange={setIcon} />
      </div>

      <p className="mt-4 text-[13px] font-medium">Preview</p>
      <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-[#ff5870] bg-[#ff5870] px-4 py-2.5 text-sm text-white">
        <DynamicIcon name={icon} size={16} />
        {name.trim() || "Name"}
      </span>
    </AdminModal>
  );
}
