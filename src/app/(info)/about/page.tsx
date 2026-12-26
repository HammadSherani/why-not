import type { Metadata } from "next";
import { BadgeCheck, CalendarPlus, HeartHandshake, MessageCircle } from "lucide-react";
import { InfoCards, InfoContactCta, InfoHeader, InfoSection } from "@/components/info/InfoBlocks";

export const metadata: Metadata = {
  title: "About",
  description: "WhyNot helps people meet over real plans instead of endless swiping.",
};

export default function AboutPage() {
  return (
    <>
      <InfoHeader
        eyebrow="About"
        title="Less swiping. More doing."
        intro="WhyNot is a place to meet new people over real plans: dinner, a hike, a gig or a coffee. Instead of chatting for weeks, you start with something you both want to do."
      />

      <InfoSection title="Why we built WhyNot">
        <p>
          Meeting someone new shouldn&apos;t start with an endless feed. We think the best way to get to know someone is
          to do something together. So on WhyNot, every connection begins with a plan, a time and a place, and with
          people who have verified who they are.
        </p>
      </InfoSection>

      <InfoSection title="How it works">
        <InfoCards
          items={[
            {
              icon: CalendarPlus,
              title: "Post a plan",
              body: "Say what you want to do, when, and roughly where.",
            },
            {
              icon: HeartHandshake,
              title: "Get requests",
              body: "People who like your plan ask to join. You choose who to accept.",
            },
            {
              icon: MessageCircle,
              title: "Match and chat",
              body: "Once you accept, the venue is revealed and you can chat to sort out the details.",
            },
            {
              icon: BadgeCheck,
              title: "Meet with confidence",
              body: "Every member is identity-verified, and you can block or report anyone.",
            },
          ]}
        />
      </InfoSection>

      <InfoContactCta topic="feedback" text="Have an idea or feedback? We'd love to hear it." />
    </>
  );
}
