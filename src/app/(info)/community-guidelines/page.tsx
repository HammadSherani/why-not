import type { Metadata } from "next";
import Link from "next/link";
import { InfoContactCta, InfoHeader, InfoSection, infoLink } from "@/components/info/InfoBlocks";

export const metadata: Metadata = {
  title: "Community Guidelines",
  description: "The rules every WhyNot member agrees to, so everyone can meet new people safely and with respect.",
};

const sections: { title: string; points: string[] }[] = [
  {
    title: "Be yourself",
    points: [
      "Use your real name, your real age and recent photos of yourself.",
      "Don't pretend to be someone else, and don't create more than one account.",
      "You must be 18 or older to use WhyNot.",
    ],
  },
  {
    title: "Be respectful",
    points: [
      "Treat people the way you'd like to be treated, in chat and in person.",
      "No harassment, bullying, threats or hate speech, including about anyone's race, religion, gender, sexuality, disability or background.",
      "No unwanted sexual messages or images. A plan is not consent to anything.",
      "If someone says no, declines your request or stops replying, respect it.",
    ],
  },
  {
    title: "Post real plans",
    points: [
      "Only post plans you actually intend to go to, with a correct time and area.",
      "If you can't make it, cancel the plan or tell your match as early as you can.",
      "Plans must be legal and safe, in public places.",
    ],
  },
  {
    title: "Keep it genuine",
    points: [
      "No selling, advertising, spam or asking for money.",
      "No escort or paid companionship services of any kind.",
      "Don't share other people's private information or photos without permission.",
    ],
  },
];

export default function CommunityGuidelinesPage() {
  return (
    <>
      <InfoHeader
        eyebrow="Community"
        title="Community Guidelines"
        intro="WhyNot works because members are real, respectful and show up. Everyone agrees to these rules when they join."
      />

      {sections.map((section) => (
        <InfoSection key={section.title} title={section.title}>
          <ul className="list-disc space-y-2 pl-5">
            {section.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </InfoSection>
      ))}

      <InfoSection title="What happens if someone breaks the rules">
        <p>
          Our team reviews every report. Depending on what happened, we may warn the member, remove their plans or
          deactivate their account. Serious cases, like threats of violence, may be passed to the police. See{" "}
          <Link href="/report-a-user" className={infoLink}>
            how to report a user
          </Link>{" "}
          and our{" "}
          <Link href="/legal/terms" className={infoLink}>
            Terms of Service
          </Link>
          .
        </p>
      </InfoSection>

      <InfoContactCta topic="safety" text="Seen something that breaks these rules? Let us know." />
    </>
  );
}
