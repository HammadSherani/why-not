"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, ArrowUpToLine, GripVertical, Info, Pencil, Plus, Search, Trash2 } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import DynamicIcon from "@/components/ui/DynamicIcon";
import { AdminEmpty, AdminMenu, AdminModal, AdminSearch, AdminTabs, adminButton, type MenuAction } from "@/components/admin/controls";
import { AdminCard } from "@/components/admin/ui";
import { clearTaxonomyCache } from "@/hooks/use-taxonomy";
import { apiDelete, apiGet, apiPatch, apiPost, apiRequest, errorMessage } from "@/lib/api-client";
import IconPicker from "@/components/admin/IconPicker";
import { iconFor } from "@/lib/icon-for";
import { DEFAULT_ICON } from "@/lib/icons";
import { TAXONOMY_NAME_MAX, taxonomyNameError, type TaxonomyOption } from "@/lib/taxonomy";
import type { AdminTaxonomyItem, ApiResponse } from "@/types";

type Filter = "ALL" | "SHOWN" | "HIDDEN";

/**
 * Admin page for plan categories: add, rename, change icon, reorder, show/hide and delete when unused.
 * Updates optimistically so toggles and reordering feel instantaneous.
 */
export default function AdminCategoriesPage() {
  const [items, setItems] = useState<AdminTaxonomyItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminTaxonomyItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminTaxonomyItem | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<AdminTaxonomyItem[]>("/api/admin/categories");
    if (result.success) {
      setItems(result.data);
      setLoadError(null);
    } else setLoadError(errorMessage(result));
  }, []);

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

    const result = await apiPatch<TaxonomyOption>(`/api/admin/categories/${item.id}`, { active: nextActive });
    markPending(item.id, false);

    if (!result.success) {
      setItems((current) =>
        current?.map((row) => (row.id === item.id ? { ...row, active: item.active } : row)) ?? null
      );
      toast.error(errorMessage(result));
      return;
    }

    clearTaxonomyCache("categories");
    toast.success(nextActive ? `${item.name} is shown to users` : `${item.name} is hidden from users`, {
      id: `toggle-${item.id}`,
    });
  }

  // Order saving: one request at a time. Changes made meanwhile are combined into the next one.
  const confirmedOrder = useRef<string[]>([]);
  const queuedOrder = useRef<string[] | null>(null);
  const savingOrder = useRef(false);

  /** Shows the new order at once, saves it in the background and restores the last saved one on failure. */
  async function saveOrder(next: AdminTaxonomyItem[], previous: AdminTaxonomyItem[]) {
    if (next.every((row, index) => row.id === previous[index]?.id)) return;
    setItems(next);
    queuedOrder.current = next.map((row) => row.id);
    if (savingOrder.current) return;

    savingOrder.current = true;
    confirmedOrder.current = previous.map((row) => row.id);
    let failure: Extract<ApiResponse<unknown>, { success: false }> | null = null;
    while (queuedOrder.current) {
      const ids: string[] = queuedOrder.current;
      queuedOrder.current = null;
      const result = await apiRequest("PUT", "/api/admin/categories", { ids });
      failure = result.success ? null : result;
      if (result.success) confirmedOrder.current = ids;
    }
    savingOrder.current = false;
    clearTaxonomyCache("categories");

    if (!failure) {
      toast.success("Order saved", { id: "category-order" });
      return;
    }
    toast.error(errorMessage(failure), { id: "category-order" });
    // Only the order goes back; toggles and edits made in the meantime stay.
    const position = new Map(confirmedOrder.current.map((id, index) => [id, index]));
    const at = (row: AdminTaxonomyItem) => position.get(row.id) ?? position.size;
    setItems((current) => (current ? [...current].sort((a, b) => at(a) - at(b)) : current));
    if (failure.code === "ORDER_OUTDATED") void load();
  }

  function moveTo(item: AdminTaxonomyItem, target: number) {
    if (!items) return;
    const index = items.findIndex((row) => row.id === item.id);
    if (index === -1 || target < 0 || target >= items.length || target === index) return;
    const next = [...items];
    next.splice(target, 0, ...next.splice(index, 1));
    void saveOrder(next, items);
  }

  // Drag & drop: the row moves live while dragging; the order is saved once on drop.
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [armedId, setArmedId] = useState<string | null>(null);
  const dragStart = useRef<AdminTaxonomyItem[] | null>(null);

  function onDragStart(event: DragEvent<HTMLLIElement>, item: AdminTaxonomyItem) {
    dragStart.current = items;
    setDraggingId(item.id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item.id);
  }

  function onDragOver(event: DragEvent<HTMLLIElement>, over: AdminTaxonomyItem) {
    if (!draggingId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (over.id === draggingId) return;
    setItems((current) => {
      if (!current) return current;
      const from = current.findIndex((row) => row.id === draggingId);
      const to = current.findIndex((row) => row.id === over.id);
      if (from === -1 || to === -1) return current;
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function onDragEnd() {
    const previous = dragStart.current;
    dragStart.current = null;
    setDraggingId(null);
    setArmedId(null);
    if (previous && items) void saveOrder(items, previous);
  }

  async function confirmDelete(item: AdminTaxonomyItem) {
    setIsDeleting(true);
    const result = await apiDelete(`/api/admin/categories/${item.id}`);
    setIsDeleting(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setDeleting(null);
    setItems((current) => current?.filter((row) => row.id !== item.id) ?? null);
    clearTaxonomyCache("categories");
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
  const canReorder = filter === "ALL" && !needle;

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="The activity types users pick when they create a plan and filter in Discover."
        actions={
          <button type="button" onClick={() => setEditing("new")} className={adminButton.primary}>
            <Plus size={15} /> Add category
          </button>
        }
      />

      <AdminCard className="overflow-hidden">
        {items === null && loadError ? (
          <AdminEmpty
            icon={<Info size={22} />}
            title="Could not load categories"
            description={loadError}
            action={
              <button
                type="button"
                onClick={() => {
                  setLoadError(null);
                  void load();
                }}
                className={adminButton.secondary}
              >
                Try again
              </button>
            }
          />
        ) : items === null ? (
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="size-10 shrink-0 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/10" />
                <div className="flex-1 space-y-2">
                  <span className="block h-3.5 w-32 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
                  <span className="block h-3 w-20 animate-pulse rounded bg-black/[0.04] dark:bg-white/[0.06]" />
                </div>
                <span className="h-5 w-9 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/10" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <AdminEmpty
            icon={<Plus size={22} />}
            title="No categories yet"
            description="Add the first category so users can create plans."
          />
        ) : (
          <>
            <div className="px-4 pt-3 sm:px-5">
              <AdminTabs
                label="Filter categories"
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
                <AdminSearch value={search} onChange={setSearch} placeholder="Search categories" />
              </div>
              <p className="flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60">
                <Info size={13} />
                {canReorder ? "Drag the handle to set the order users see." : "Clear the filter and search to reorder."}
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
                    ...(canReorder
                      ? [
                          { label: "Move to top", icon: ArrowUpToLine, disabled: index === 0, onSelect: () => moveTo(item, 0) },
                          { label: "Move up", icon: ArrowUp, disabled: index === 0, onSelect: () => moveTo(item, index - 1) },
                          {
                            label: "Move down",
                            icon: ArrowDown,
                            disabled: index === items.length - 1,
                            onSelect: () => moveTo(item, index + 1),
                          },
                        ]
                      : []),
                    item.usage > 0
                      ? { label: "Delete (in use — hide it instead)", icon: Trash2, disabled: true, onSelect: () => {} }
                      : { label: "Delete", icon: Trash2, danger: true, onSelect: () => setDeleting(item) },
                  ];
                  return (
                    <li
                      key={item.id}
                      draggable={canReorder && armedId === item.id}
                      onDragStart={(event) => onDragStart(event, item)}
                      onDragOver={(event) => onDragOver(event, item)}
                      onDrop={(event) => event.preventDefault()}
                      onDragEnd={onDragEnd}
                      className={`flex items-center gap-3 border-b border-black/[0.05] px-4 py-3 transition-colors last:border-0 dark:border-white/[0.06] sm:px-5 ${
                        draggingId === item.id
                          ? "bg-[#ff5870]/[0.06] opacity-60"
                          : "hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                      }`}
                    >
                      {canReorder && (
                        <span
                          aria-hidden
                          title="Drag to reorder"
                          onPointerDown={() => setArmedId(item.id)}
                          onPointerUp={() => setArmedId(null)}
                          className="-ml-1.5 flex h-8 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-black/30 transition-colors hover:bg-black/5 hover:text-black/60 active:cursor-grabbing dark:text-white/30 dark:hover:bg-white/10 dark:hover:text-white/60"
                        >
                          <GripVertical size={15} />
                        </span>
                      )}

                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                          item.active ? "bg-[#ff5870]/10 text-[#ff5870]" : "bg-black/[0.05] text-black/60 dark:bg-white/10 dark:text-white/60"
                        }`}
                      >
                        <Icon size={18} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[13px] font-medium transition-colors duration-200 ${item.active ? "" : "text-black/60 dark:text-white/60"}`}>
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
                          {item.usage === 0 ? "Not used yet" : `Used by ${item.usage} plan${item.usage === 1 ? "" : "s"}`}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.active}
                        aria-label={`Show ${item.name} to users`}
                        title={item.active ? "Hide from users" : "Show to users"}
                        disabled={rowPending}
                        onClick={() => void toggleActive(item)}
                        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 disabled:cursor-wait ${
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
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved, message) => {
            setEditing(null);
            clearTaxonomyCache("categories");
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
  item,
  onClose,
  onSaved,
}: {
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
      ? await apiPatch<TaxonomyOption>(`/api/admin/categories/${item.id}`, body)
      : await apiPost<TaxonomyOption>("/api/admin/categories", body);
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
      title={item ? "Edit category" : "Add category"}
      onClose={onClose}
      busy={busy}
      width="max-w-lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void save()} disabled={busy} className={adminButton.primary}>
            {busy ? "Saving..." : item ? "Save changes" : "Add category"}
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
        <label htmlFor="category-name" className="block text-[13px] font-medium">
          Name
        </label>
        <input
          id="category-name"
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
          <span className="text-black/60 dark:text-white/60">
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
