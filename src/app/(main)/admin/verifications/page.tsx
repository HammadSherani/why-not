"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api-client";
import { ageFrom } from "@/lib/plans";
import type { AdminVerification } from "@/types";
import AdminUserCell from "../AdminUserCell";

export default function AdminVerificationsPage() {
  const [queue, setQueue] = useState<AdminVerification[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    apiGet<AdminVerification[]>("/api/admin/verifications").then((result) => {
      if (result.success) setQueue(result.data);
      else {
        setQueue([]);
        toast.error(errorMessage(result));
      }
    });
  }, []);

  async function decide(user: AdminVerification, decision: "APPROVE" | "REJECT") {
    setBusyId(user.id);
    const result = await apiPost(`/api/admin/verifications/${user.id}`, { decision });
    setBusyId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setQueue((current) => current?.filter((item) => item.id !== user.id) ?? current);
    toast.success(decision === "APPROVE" ? `${user.firstName} is now verified` : `${user.firstName}'s selfie was rejected`);
  }

  if (queue === null) return <p className="text-sm text-black/50 dark:text-white/50">Loading...</p>;
  if (queue.length === 0) {
    return (
      <p className="rounded-xl border border-black/10 bg-white p-6 text-center text-sm text-black/50 dark:border-white/10 dark:bg-[#111] dark:text-white/50">
        No selfies waiting for review.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-black/60 dark:text-white/60">
        Approve only when the selfie clearly shows the same person as the profile photos.
      </p>
      {queue.map((user) => {
        const age = ageFrom(user.birthDate);
        const profilePhotos = [user.avatar, ...user.photos].filter((photo) => photo !== null);
        return (
          <article key={user.id} className="rounded-xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#111]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <AdminUserCell user={user} />
              <p className="text-xs text-black/50 dark:text-white/50">
                {age !== null && `Age ${age} · `}Submitted {new Date(user.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-4">
              <figure>
                <div className="relative h-48 w-36 overflow-hidden rounded-lg border-2 border-[#ff5870]">
                  {user.selfie ? (
                    // Private image: shown straight from Cloudinary's signed URL, never through the shared image cache.
                    <Image src={user.selfie.url} alt="Selfie" fill unoptimized className="object-cover" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-xs text-black/40">No selfie</span>
                  )}
                </div>
                <figcaption className="mt-1 text-center text-xs font-semibold text-[#ff5870]">Selfie</figcaption>
              </figure>
              {profilePhotos.map((photo, index) => (
                <figure key={`${photo.publicId}-${index}`}>
                  <div className="relative h-48 w-36 overflow-hidden rounded-lg">
                    <Image src={photo.url} alt={`Profile photo ${index + 1}`} fill sizes="144px" className="object-cover" />
                  </div>
                  <figcaption className="mt-1 text-center text-xs text-black/50 dark:text-white/50">
                    {index === 0 && user.avatar ? "Profile photo" : `Photo ${index + 1}`}
                  </figcaption>
                </figure>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => decide(user, "APPROVE")}
                disabled={busyId !== null}
                className="rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => decide(user, "REJECT")}
                disabled={busyId !== null}
                className="rounded-md border border-black/20 px-5 py-2 text-sm font-semibold hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
              >
                Reject
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
