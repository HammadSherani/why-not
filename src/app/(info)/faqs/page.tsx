import type { Metadata } from "next";
import { InfoContactCta, InfoFaq, InfoHeader, InfoSection } from "@/components/info/InfoBlocks";
import { faqGroups } from "@/lib/faqs";

export const metadata: Metadata = {
  title: "FAQs",
  description: "Answers to common questions about WhyNot: plans, matches, verification, safety and your account.",
};

export default function FaqsPage() {
  return (
    <>
      <InfoHeader
        eyebrow="FAQs"
        title="Frequently asked questions"
        intro="Everything you need to know about plans, matches, verification and your account."
      />
      {faqGroups.map((group) => (
        <div key={group.id} id={group.id} className="scroll-mt-24">
          <InfoSection title={group.title}>
            <InfoFaq items={group.items} />
          </InfoSection>
        </div>
      ))}
      <InfoContactCta topic="support" text="Didn't find your answer? Send us a message." />
    </>
  );
}
