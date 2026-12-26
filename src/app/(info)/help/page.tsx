import type { Metadata } from "next";
import Link from "next/link";
import { CalendarHeart, Flag, KeyRound, MessageCircle, ShieldCheck, UserRoundCheck } from "lucide-react";
import { InfoCards, InfoContactCta, InfoFaq, InfoHeader, InfoSection, infoLink } from "@/components/info/InfoBlocks";
import { faqGroups } from "@/lib/faqs";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Guides and answers for using WhyNot: getting started, plans, safety and your account.",
};

const popular = faqGroups.flatMap((group) => group.items.slice(0, 2)).slice(0, 6);

export default function HelpPage() {
  return (
    <>
      <InfoHeader
        eyebrow="Help Center"
        title="How can we help?"
        intro="Find answers about getting started, plans and matches, staying safe and managing your account."
      />

      <InfoSection title="Browse by topic">
        <InfoCards
          items={[
            {
              icon: UserRoundCheck,
              title: "Getting started",
              body: "Signing up, building your profile and verifying your identity.",
              href: "/faqs#getting-started",
              cta: "Read more",
            },
            {
              icon: CalendarHeart,
              title: "Plans and matches",
              body: "Creating plans, requesting to join and what happens when you match.",
              href: "/faqs#plans",
              cta: "Read more",
            },
            {
              icon: ShieldCheck,
              title: "Safety and privacy",
              body: "Meeting safely, who can see what, blocking and reporting.",
              href: "/safety",
              cta: "Safety Center",
            },
            {
              icon: KeyRound,
              title: "Your account",
              body: "Passwords, devices, notifications and deleting your account.",
              href: "/faqs#account",
              cta: "Read more",
            },
            {
              icon: Flag,
              title: "Report a user",
              body: "Someone made you uncomfortable or broke the rules? Here's what to do.",
              href: "/report-a-user",
              cta: "How to report",
            },
            {
              icon: MessageCircle,
              title: "Contact support",
              body: "Can't find what you need? Send our team a message.",
              href: "/contact?topic=support",
              cta: "Contact us",
            },
          ]}
        />
      </InfoSection>

      <InfoSection title="Popular questions">
        <InfoFaq items={popular} />
        <p className="mt-4 text-sm">
          <Link href="/faqs" className={infoLink}>
            See all FAQs
          </Link>
        </p>
      </InfoSection>

      <InfoContactCta topic="support" />
    </>
  );
}
