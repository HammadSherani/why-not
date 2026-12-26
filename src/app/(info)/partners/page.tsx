import type { Metadata } from "next";
import { Megaphone, Store, Ticket } from "lucide-react";
import { InfoCards, InfoContactCta, InfoHeader, InfoSection } from "@/components/info/InfoBlocks";

export const metadata: Metadata = {
  title: "Partners",
  description: "Partner with WhyNot: venues, events and brands that bring people together.",
};

export default function PartnersPage() {
  return (
    <>
      <InfoHeader
        eyebrow="Partners"
        title="Bring people together with us"
        intro="Every WhyNot plan happens somewhere: a restaurant, a café, a gallery, a stadium. We'd love to work with places and brands that make those plans better."
      />

      <InfoSection title="Ways to partner">
        <InfoCards
          items={[
            {
              icon: Store,
              title: "Venues",
              body: "Restaurants, cafés, bars and activity spots that want to welcome people meeting for the first time.",
            },
            {
              icon: Ticket,
              title: "Events",
              body: "Concerts, classes, tours and experiences that make a great first plan.",
            },
            {
              icon: Megaphone,
              title: "Brands",
              body: "Brands that share our values of real connection and safety.",
            },
          ]}
        />
      </InfoSection>

      <InfoContactCta topic="partnership" text="Interested? Tell us about your venue or brand." />
    </>
  );
}
