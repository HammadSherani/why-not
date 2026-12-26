import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Ban, EyeOff, LogOut, MapPin, Users } from "lucide-react";
import { InfoCards, InfoContactCta, InfoHeader, InfoSection, infoLink } from "@/components/info/InfoBlocks";

export const metadata: Metadata = {
  title: "Safety Center",
  description: "How WhyNot keeps members safe, and tips for meeting someone new.",
};

const tips = [
  "Meet in a busy public place for the first time, like a café, restaurant or park, never at a private home.",
  "Tell a friend or family member where you're going, who you're meeting and when you expect to be back.",
  "Arrange your own way there and back, and keep your phone charged.",
  "Keep the conversation in WhyNot chat until you trust the person. Don't share your address or money details.",
  "Stay in control of your drinks and belongings, and leave whenever you feel uncomfortable. You don't owe anyone an explanation.",
  "Trust your instincts. If something feels off, block and report the person.",
];

export default function SafetyPage() {
  return (
    <>
      <InfoHeader
        eyebrow="Safety Center"
        title="Meet people, safely"
        intro="WhyNot is built so you can meet new people over real plans with confidence. Here's how we protect you, and how you can protect yourself."
      />

      <InfoSection title="How WhyNot protects you">
        <InfoCards
          items={[
            {
              icon: BadgeCheck,
              title: "Verified members",
              body: "Everyone takes a selfie that our team checks against their profile photo before they can create or join plans.",
            },
            {
              icon: EyeOff,
              title: "Venue hidden until you match",
              body: "Others only see the general area of a plan. The exact place is shown only to the person the host accepts.",
            },
            {
              icon: Users,
              title: "Your details stay private",
              body: "Your email and phone number are never shown to other members, and selfies are seen only by our review team.",
            },
            {
              icon: Ban,
              title: "Block anyone, anytime",
              body: "Blocked people can't see your plans or message you, and you won't see theirs.",
            },
            {
              icon: MapPin,
              title: "Reports reviewed by people",
              body: "Our team reviews every report and can warn or deactivate accounts that break the rules.",
            },
            {
              icon: LogOut,
              title: "Log out everywhere",
              body: "Lost a phone? Log out of all devices from Profile → Account safety in one tap.",
            },
          ]}
        />
      </InfoSection>

      <InfoSection title="Tips for meeting up">
        <ul className="list-disc space-y-2 pl-5">
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </InfoSection>

      <InfoSection title="If something goes wrong">
        <p>
          If you are in immediate danger, call your local emergency number. Once you&apos;re safe,{" "}
          <Link href="/report-a-user" className={infoLink}>
            report the person
          </Link>{" "}
          so our team can act, and read our{" "}
          <Link href="/community-guidelines" className={infoLink}>
            Community Guidelines
          </Link>{" "}
          to see what isn&apos;t allowed.
        </p>
      </InfoSection>

      <InfoContactCta topic="safety" text="Have a safety concern? Tell us and we'll look into it." />
    </>
  );
}
