/**
 * Pages linked from the site (mainly the footer) that aren't built yet.
 * Each gets a "Coming soon" page at /coming-soon/<slug>; build the real page, then point the link at it.
 */
interface ComingSoonPage {
  title: string;
  description: string;
  /** Shown in a callout: what the visitor can do until the page exists. */
  hint?: string;
}

const pages = {
  "help-center": {
    title: "Help Center",
    description: "Step-by-step guides and answers to common questions are on their way.",
  },
  "contact-support": {
    title: "Contact Support",
    description: "A direct line to our support team is being set up.",
  },
  "safety-center": {
    title: "Safety Center",
    description: "Tips for meeting safely, verifying people and staying in control of your plans.",
    hint: "Until then: meet in public places, tell a friend where you're going, and verify your identity in your profile.",
  },
  "community-guidelines": {
    title: "Community Guidelines",
    description: "The standards that keep WhyNot friendly, respectful and safe for everyone.",
    hint: "Our Terms of Service already cover how members should treat each other.",
  },
  "report-a-user": {
    title: "Report a User",
    description: "A dedicated page for reporting problems is coming.",
    hint: "You can already report someone you've matched with: open your chat with them and choose Report.",
  },
  about: {
    title: "About WhyNot",
    description: "The story behind WhyNot and the people building it.",
  },
  careers: {
    title: "Careers",
    description: "We'll share open roles here when we're hiring.",
  },
  partners: {
    title: "Partners",
    description: "Venues and brands will soon be able to partner with WhyNot.",
  },
  "contact-us": {
    title: "Contact Us",
    description: "A contact form for press, partnerships and general questions is on its way.",
  },
  faqs: {
    title: "FAQs",
    description: "Quick answers to the questions people ask us most.",
  },
} satisfies Record<string, ComingSoonPage>;

export type ComingSoonSlug = keyof typeof pages;
export const comingSoonPages: Record<ComingSoonSlug, ComingSoonPage> = pages;

export const comingSoonHref = (slug: ComingSoonSlug) => `/coming-soon/${slug}`;
