/** Contact form topics and limits, shared by the form and the API. */
export const CONTACT_TOPICS = {
  support: "Help with my account",
  safety: "Safety or reporting a user",
  feedback: "Feedback or an idea",
  partnership: "Partnership",
  press: "Press",
  other: "Something else",
} as const;

export type ContactTopic = keyof typeof CONTACT_TOPICS;

export const isContactTopic = (value: string | null | undefined): value is ContactTopic =>
  !!value && Object.hasOwn(CONTACT_TOPICS, value);

export const CONTACT_LIMITS = { name: 80, email: 254, message: 2000, messageMin: 10 } as const;
