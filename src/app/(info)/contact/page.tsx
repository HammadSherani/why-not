import type { Metadata } from "next";
import Link from "next/link";
import ContactForm from "@/components/info/ContactForm";
import { InfoHeader, infoLink } from "@/components/info/InfoBlocks";
import { isContactTopic } from "@/lib/contact";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Send a message to the WhyNot team: account help, safety, feedback or partnerships.",
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [{ topic }, user] = await Promise.all([searchParams, getCurrentUser()]);

  return (
    <>
      <InfoHeader
        eyebrow="Contact"
        title="Get in touch"
        intro="Questions, problems or ideas: send us a message and we'll reply by email, usually within 1–2 working days."
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
        <ContactForm
          defaultTopic={isContactTopic(topic) ? topic : "support"}
          defaultName={user ? `${user.firstName} ${user.lastName}`.trim() : ""}
          defaultEmail={user?.email ?? ""}
        />
        <aside className="space-y-4 text-sm text-black/60 dark:text-white/60">
          <div className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
            <h2 className="font-semibold text-black dark:text-white">Feel unsafe right now?</h2>
            <p className="mt-1">
              If you&apos;re in danger, call your local emergency number first. Then block the person and report them
              from their profile or chat.
            </p>
            <Link href="/safety" className={`${infoLink} mt-2 inline-block`}>
              Safety Center
            </Link>
          </div>
          <div className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
            <h2 className="font-semibold text-black dark:text-white">Quick answers</h2>
            <p className="mt-1">Many questions are already answered in our FAQs.</p>
            <Link href="/faqs" className={`${infoLink} mt-2 inline-block`}>
              Read the FAQs
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
