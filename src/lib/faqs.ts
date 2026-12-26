/** Questions and answers used on the FAQs page and the Help Center. Keep them true to how the app works. */
export interface FaqGroup {
  id: string;
  title: string;
  items: { q: string; a: string }[];
}

export const faqGroups: FaqGroup[] = [
  {
    id: "getting-started",
    title: "Getting started",
    items: [
      {
        q: "What is WhyNot?",
        a: "WhyNot helps you meet people over real plans. Someone posts a plan, like dinner, a hike or a concert, and others ask to join. When the host accepts you, you're matched and can chat and meet up.",
      },
      {
        q: "Who can join?",
        a: "Anyone aged 18 or over. You sign up with your email, confirm it with a 6-digit code, fill in your profile and add a profile photo.",
      },
      {
        q: "Why do I need to verify my identity?",
        a: "So everyone you meet is who they say they are. You take a quick selfie (or upload one), and our team compares it with your profile photo. Once you're verified you can create and join plans.",
      },
      {
        q: "How long does verification take?",
        a: "Our team reviews selfies by hand, usually within a day. You'll get an email and an in-app notification when it's done. If it isn't approved, you'll see the reason and can submit a new selfie.",
      },
    ],
  },
  {
    id: "plans",
    title: "Plans and matches",
    items: [
      {
        q: "How do I create a plan?",
        a: "Go to Plan → Create a plan. Add a title, the activity, the date and time, the public area (like a city or neighbourhood), the venue, how you'd like to split the bill and a photo. You'll see a preview of the public card before it goes live.",
      },
      {
        q: "Who can see the venue of my plan?",
        a: "Only the person you accept. Everyone else sees the public area, date and time. The exact venue stays hidden until you're matched.",
      },
      {
        q: "How do I join someone's plan?",
        a: "Open Discover, browse the plans and tap Request to join. The host gets your request. You can follow it under your requested plans, and withdraw it while it's pending.",
      },
      {
        q: "What happens when a host accepts me?",
        a: "You're matched: you both see a match screen, the venue is revealed to you, and a chat opens so you can arrange the details.",
      },
      {
        q: "Can I cancel a plan?",
        a: "Yes. Choose Cancel plan from your plan or from the chat with your match. Anyone who asked to join, or the person you matched with, is told it's off.",
      },
      {
        q: "Why don't I see some plans in Discover?",
        a: "Discover hides your own plans, plans you've already asked to join or skipped, and plans from people you've blocked or who blocked you. Your filters (activity, date, distance and so on) also apply. Try clearing them.",
      },
    ],
  },
  {
    id: "safety",
    title: "Safety and privacy",
    items: [
      {
        q: "How do I report someone?",
        a: "Open their profile, or your chat with them, and choose Report. Pick a reason and add any details. Reports go to our team, who can warn or suspend the account.",
      },
      {
        q: "How do I block someone?",
        a: "Open their profile, or your chat with them, and choose Block. You won't see each other's plans or be able to message each other. You can unblock people under Profile → Account safety.",
      },
      {
        q: "Who can see my email and phone number?",
        a: "Nobody else. Other members see your public profile (name, photos, age, city, bio and interests), never your email or phone number.",
      },
      {
        q: "What happens to my selfie?",
        a: "It's used only to verify your identity. Only our review team can see it; other members never do.",
      },
    ],
  },
  {
    id: "account",
    title: "Your account",
    items: [
      {
        q: "I forgot my password.",
        a: "On the login page choose Forgot password, enter your email and we'll send you a code to set a new one.",
      },
      {
        q: "How do I log out of a device I've lost?",
        a: "Go to Profile → Account safety and choose Log out of all devices. Every browser and phone signed in to your account is logged out. Changing your password does this too.",
      },
      {
        q: "How do I turn notifications on or off?",
        a: "Go to Profile → Preferences. You can choose what you're notified about and turn browser push notifications on or off for this device.",
      },
      {
        q: "How do I delete my account?",
        a: "Go to Profile → Preferences → Danger zone and choose Delete account. Your profile and open plans disappear right away.",
      },
    ],
  },
];
