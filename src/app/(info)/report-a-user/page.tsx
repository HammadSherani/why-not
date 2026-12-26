import type { Metadata } from "next";
import Link from "next/link";
import { InfoContactCta, InfoHeader, InfoSection, infoLink } from "@/components/info/InfoBlocks";

export const metadata: Metadata = {
  title: "Report a user",
  description: "How to report or block someone on WhyNot, and what happens after you do.",
};

const steps = [
  "Open the person's profile, or your chat with them.",
  "Choose Report.",
  "Pick the reason that fits best and add any details that will help our team understand what happened.",
  "Send the report. You can also block the person straight away.",
];

export default function ReportUserPage() {
  return (
    <>
      <InfoHeader
        eyebrow="Safety"
        title="Report a user"
        intro="If someone made you feel unsafe, was disrespectful, or broke our Community Guidelines, tell us. Reports are confidential: the person is never told who reported them."
      />

      <InfoSection title="How to report someone">
        <ol className="list-decimal space-y-2 pl-5">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </InfoSection>

      <InfoSection title="Block someone">
        <p>
          Blocking is instant: you won&apos;t see each other&apos;s plans or be able to message each other. Choose
          Block from their profile or chat. You can see and undo blocks under Profile → Account safety.
        </p>
      </InfoSection>

      <InfoSection title="What happens next">
        <p>
          Our team reviews every report. We may warn the member, remove their plans or deactivate their account. We
          may not be able to tell you the outcome, to protect everyone&apos;s privacy.
        </p>
      </InfoSection>

      <InfoSection title="Can't report in the app?">
        <p>
          If you can&apos;t open their profile anymore, or the problem is about something else, use the{" "}
          <Link href="/contact?topic=safety" className={infoLink}>
            contact form
          </Link>{" "}
          and include their name and the plan. If you&apos;re in immediate danger, call your local emergency number
          first.
        </p>
      </InfoSection>

      <InfoContactCta topic="safety" text="Need to tell us more? Send a message to our safety team." />
    </>
  );
}
