// Adds 10 demo members to an EXISTING database, so the app has something to show:
//   - 10 verified, complete profiles in Istanbul (avatar, gallery, bio, interests)
//   - 20 plans: some later today (Featured Plans on the home page), upcoming ones,
//     matched, completed and one cancelled
//   - join requests (pending, accepted, declined), matches with chat messages,
//     plan views and the notifications that go with them
//   - if the seed user (SEED_USER_EMAIL) exists: requests to their plans and two chats with them
//
//   npm run seed:demo                 adds the demo data (stops if it is already there)
//   npm run seed:demo -- --fresh      removes the demo data, then adds it again (new "today" plans)
//   npm run seed:demo -- --remove     removes the demo data and nothing else
//
// Demo accounts use @example.com emails, so they are easy to find and remove.
// Nothing outside the demo data is deleted. Photos are served from /public, nothing is uploaded.
//
// Reads from .env: DATABASE_URL, and DEMO_USER_PASSWORD (or SEED_USER_PASSWORD) as the demo login password.
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const REMOVE = process.argv.includes("--remove");
const FRESH = process.argv.includes("--fresh");
const DOMAIN = "example.com";
const demoEmail = (first) => `${first.toLowerCase()}.demo@${DOMAIN}`;

// ---------- settings ----------

const password = process.env.DEMO_USER_PASSWORD || process.env.SEED_USER_PASSWORD;
if (!REMOVE) {
  const problem = !password
    ? "Set DEMO_USER_PASSWORD (or SEED_USER_PASSWORD) in .env: it becomes the demo accounts' password."
    : password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)
      ? "The demo password must be 8-72 characters with a letter and a number."
      : null;
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
}
const seedUserEmail = (process.env.SEED_USER_EMAIL || "naveedabbasi8651@gmail.com").trim().toLowerCase();

// ---------- data ----------

const AV = (name) => ({ url: `/assets/demo/avatars/${name}.png`, publicId: `demo/avatars/${name}` });
const IMG = (file) => ({ url: encodeURI(`/assets/website-images/${file}`), publicId: `demo/${file}` });

const USERS = [
  {
    key: "sofia", firstName: "Sofia", lastName: "Demir", gender: "FEMALE", birth: [1997, 4, 12],
    bio: "Architect by day, sketchbook always in my bag. I love slow mornings, ferries and finding quiet cafés.",
    interests: ["Art & Design", "Travel", "Food"], photos: ["c-1.png", "h-6.png"],
    socialLinks: { instagram: "sofia.sketches" },
  },
  {
    key: "emre", firstName: "Emre", lastName: "Kaya", gender: "MALE", birth: [1995, 8, 3],
    bio: "Runner, home cook and football fan. Looking for people to explore the city with after work.",
    interests: ["Sports", "Gym", "Food"], photos: ["h-4.png", "h-1.png"],
  },
  {
    key: "lucia", firstName: "Lucia", lastName: "Romero", gender: "FEMALE", birth: [1998, 1, 22],
    bio: "From Valencia, living in Istanbul for two years. Jazz, old films and long dinners with good people.",
    interests: ["Music", "Movie", "Art & Design"], photos: ["01.png", "c-3.png"],
    socialLinks: { spotify: "luciaromero" },
  },
  {
    key: "daniel", firstName: "Daniel", lastName: "Weber", gender: "MALE", birth: [1993, 11, 9],
    bio: "Software engineer from Berlin. Board games, cycling and trying every coffee place on the Asian side.",
    interests: ["Technology", "Games", "Travel"], photos: ["f-1.png", "c-2.png"],
  },
  {
    key: "ayse", firstName: "Ayşe", lastName: "Yılmaz", gender: "FEMALE", birth: [1996, 6, 30],
    bio: "Food blogger and picnic expert. If there's a sunset and a blanket, count me in.",
    interests: ["Food", "Travel", "Music"], photos: ["h-5.png", "Frame 2147226492.png"],
    socialLinks: { instagram: "ayse.eats" },
  },
  {
    key: "omar", firstName: "Omar", lastName: "Haddad", gender: "MALE", birth: [1994, 3, 17],
    bio: "Photographer who travels for street food. Always happy to show someone a hidden spot in Eminönü.",
    interests: ["Food", "Movie", "Travel"], photos: ["h-1.png", "Frame 2147226492.png"],
  },
  {
    key: "elif", firstName: "Elif", lastName: "Şahin", gender: "FEMALE", birth: [1999, 9, 5],
    bio: "Yoga teacher and illustrator. Mornings in the park, evenings with a glass of wine and paint.",
    interests: ["Art & Design", "Music", "Gym"], photos: ["Frame 2147226491.png", "c-1.png"],
  },
  {
    key: "marco", firstName: "Marco", lastName: "Rossi", gender: "MALE", birth: [1992, 12, 1],
    bio: "Italian chef in Nişantaşı. I'll judge your pasta, but kindly. Five-a-side football on weekends.",
    interests: ["Food", "Sports", "Movie"], photos: ["c-1.png", "h-4.png"],
  },
  {
    key: "zara", firstName: "Zara", lastName: "Khan", gender: "FEMALE", birth: [1997, 2, 14],
    bio: "Product designer working remotely. Co-working cafés, hikes and planning the next trip.",
    interests: ["Travel", "Technology", "Food"], photos: ["c-2.png", "h-2.png"],
    socialLinks: { website: "https://example.com/zara" },
  },
  {
    key: "can", firstName: "Can", lastName: "Aydın", gender: "MALE", birth: [1996, 7, 21],
    bio: "Guitarist in a small band. Concerts, rooftop evenings and the odd game of basketball.",
    interests: ["Music", "Games", "Sports"], photos: ["h-2.png", "f-1.png"],
  },
];

// when: { today: n } = the n-th slot later today; { days, hour } = days from today at that Istanbul hour.
const PLANS = [
  // Sofia
  { id: "sofia-coffee", by: "sofia", when: { today: 0 }, category: "COFFEE", paymentSplit: "I_PAY", durationMinutes: 90,
    title: "Coffee and sketching in Moda", description: "I'll bring two sketchbooks. We find a café with a sea view and draw whatever we see. No skills needed.",
    venueName: "Moda Sahil Café", venueAddress: "Moda Cd., Kadıköy", photos: ["h-2.png"] },
  { id: "sofia-islands", by: "sofia", when: { days: 4, hour: 10 }, category: "TRAVEL", paymentSplit: "SPLIT_50_50", durationMinutes: 480,
    title: "Ferry day to Büyükada", description: "Early ferry, a bike or a long walk around the island and fish for lunch. Back for sunset.",
    venueName: "Kabataş ferry pier", venueAddress: "Kabataş, Beşiktaş", photos: ["Frame 2147226491.png"] },
  // Emre
  { id: "emre-run", by: "emre", when: { days: 2, hour: 7 }, category: "SPORTS", paymentSplit: "PREFER_NOT_TO_SAY", durationMinutes: 60, dressCode: "Running shoes",
    title: "Morning run along the Bosphorus", description: "An easy 8 km from Bebek to Arnavutköy and back, then simit and tea. Any pace is fine.",
    venueName: "Bebek Park", venueAddress: "Bebek, Beşiktaş", photos: ["h-4.png"] },
  { id: "emre-kebab", by: "emre", when: { today: 2 }, category: "DINNER", paymentSplit: "SPLIT_50_50", durationMinutes: 120,
    title: "Kebab night in Kadıköy", description: "My favourite ocakbaşı in the market. Loud, smoky and the best adana in town.",
    venueName: "Ocakbaşı Kadıköy", venueAddress: "Kadıköy Çarşı", photos: ["h-1.png"] },
  // Lucia
  { id: "lucia-jazz", by: "lucia", when: { days: 3, hour: 21 }, category: "MUSIC", paymentSplit: "SPLIT_50_50", durationMinutes: 150, dressCode: "Smart casual",
    title: "Live jazz night at Nardis", description: "A trio plays on Thursday. Small club, good drinks, phones away. Looking for someone who loves live music.",
    venueName: "Nardis Jazz Club", venueAddress: "Galata, Beyoğlu", photos: ["01.png"] },
  { id: "lucia-brunch", by: "lucia", when: { days: -3, hour: 11 }, status: "COMPLETED", category: "COFFEE", paymentSplit: "SPLIT_50_50", durationMinutes: 120,
    title: "Sunday brunch in Cihangir", description: "Eggs, coffee and a slow Sunday. Then a walk down to the water.",
    venueName: "Cuppa Cihangir", venueAddress: "Cihangir, Beyoğlu", photos: ["c-3.png"] },
  // Daniel
  { id: "daniel-bike", by: "daniel", when: { days: 5, hour: 9 }, category: "BIKE", paymentSplit: "SPLIT_50_50", durationMinutes: 180, dressCode: "Sportswear",
    title: "Coastal bike ride on the Asian side", description: "Rent bikes in Kadıköy and ride the coast to Bostancı. Flat, easy and lots of coffee stops.",
    venueName: "Kadıköy bike station", venueAddress: "Kadıköy pier", photos: ["c-2.png"] },
  { id: "daniel-games", by: "daniel", when: { days: 1, hour: 19 }, category: "NIGHTLIFE", paymentSplit: "I_PAY", durationMinutes: 180,
    title: "Board games bar night", description: "Catan, Codenames or something new. The first round of drinks is on me.",
    venueName: "Game Bar Moda", venueAddress: "Moda, Kadıköy", photos: ["f-1.png"] },
  // Ayşe
  { id: "ayse-picnic", by: "ayse", when: { today: 1 }, category: "PICNIC", paymentSplit: "I_PAY", durationMinutes: 150,
    title: "Sunset picnic at Fenerbahçe Park", description: "I'm making börek and lemonade. You bring the music. The sunset there is unreal.",
    venueName: "Fenerbahçe Parkı", venueAddress: "Fenerbahçe, Kadıköy", photos: ["h-5.png"] },
  { id: "ayse-cooking", by: "ayse", when: { days: 6, hour: 18 }, category: "DINNER", paymentSplit: "SPLIT_50_50", durationMinutes: 180,
    title: "Turkish home cooking class", description: "A small class in a home kitchen: mantı from scratch, then we eat everything we made.",
    venueName: "Cooking Alaturka", venueAddress: "Sultanahmet, Fatih", photos: ["h-1.png"] },
  // Omar
  { id: "omar-food", by: "omar", when: { days: 2, hour: 13 }, category: "DINNER", paymentSplit: "SPLIT_50_50", durationMinutes: 150,
    title: "Street food walk in Eminönü", description: "Balık ekmek, midye, kokoreç and a Turkish coffee at the end. Come hungry.",
    venueName: "Eminönü fish boats", venueAddress: "Eminönü, Fatih", photos: ["h-1.png"] },
  { id: "omar-bursa", by: "omar", when: { days: 8, hour: 8 }, status: "CANCELLED", category: "TRAVEL", paymentSplit: "SPLIT_50_50", durationMinutes: 720,
    title: "Weekend trip to Bursa", description: "Ferry to Bursa, İskender kebab and the old silk market.",
    venueName: "Yenikapı ferry terminal", venueAddress: "Yenikapı, Fatih", photos: ["01.png"] },
  // Elif
  { id: "elif-yoga", by: "elif", when: { today: 3 }, category: "PARK", paymentSplit: "PREFER_NOT_TO_SAY", durationMinutes: 60, dressCode: "Comfortable clothes",
    title: "Evening yoga in Maçka Park", description: "A gentle flow on the grass. I bring the mats, you bring yourself.",
    venueName: "Maçka Demokrasi Parkı", venueAddress: "Maçka, Şişli", photos: ["Frame 2147226491.png"] },
  { id: "elif-wine", by: "elif", when: { days: 3, hour: 19 }, category: "WINE", paymentSplit: "SPLIT_50_50", durationMinutes: 150,
    title: "Wine and painting evening", description: "A glass of wine, a blank canvas and no pressure. We paint the Bosphorus, badly.",
    venueName: "Paint & Sip Galata", venueAddress: "Galata, Beyoğlu", photos: ["Frame 2147226492.png"] },
  // Marco
  { id: "marco-pasta", by: "marco", when: { days: 4, hour: 20 }, category: "DINNER", paymentSplit: "YOU_PAY", durationMinutes: 120, dressCode: "Smart casual",
    title: "Real pasta night in Nişantaşı", description: "I'll take you to the one place that makes carbonara properly. Dessert is on me.",
    venueName: "Trattoria Nişantaşı", venueAddress: "Teşvikiye, Şişli", photos: ["c-1.png"] },
  { id: "marco-football", by: "marco", when: { days: -5, hour: 18 }, status: "COMPLETED", category: "SPORTS", paymentSplit: "SPLIT_50_50", durationMinutes: 90, dressCode: "Sportswear",
    title: "Five-a-side football", description: "We were one player short. Friendly game, all levels.",
    venueName: "Kuruçeşme pitch", venueAddress: "Kuruçeşme, Beşiktaş", photos: ["h-4.png"] },
  // Zara
  { id: "zara-cowork", by: "zara", when: { days: 1, hour: 10 }, category: "COFFEE", paymentSplit: "SPLIT_50_50", durationMinutes: 240,
    title: "Co-working day in a Kadıköy café", description: "Laptops, good Wi-Fi and lunch together. Great if you work remotely and miss having colleagues.",
    venueName: "Coffee Manifesto", venueAddress: "Moda, Kadıköy", photos: ["Frame 2147226178 (5).png"] },
  { id: "zara-hike", by: "zara", when: { days: 7, hour: 8 }, category: "HIKING", paymentSplit: "PREFER_NOT_TO_SAY", durationMinutes: 300, dressCode: "Hiking shoes",
    title: "Aydos Forest hike", description: "A 12 km loop to the highest hill in Istanbul with a view of the whole city.",
    venueName: "Aydos Ormanı entrance", venueAddress: "Sultanbeyli", photos: ["c-2.png"] },
  // Can
  { id: "can-rooftop", by: "can", when: { days: 2, hour: 20 }, category: "NIGHTLIFE", paymentSplit: "SPLIT_50_50", durationMinutes: 150,
    title: "Rooftop drinks in Karaköy", description: "A rooftop with a view of the old city. A couple of drinks and good conversation.",
    venueName: "Mikla Rooftop", venueAddress: "Karaköy, Beyoğlu", photos: ["h-6.png"] },
  { id: "can-concert", by: "can", when: { days: 9, hour: 21 }, category: "MUSIC", paymentSplit: "SPLIT_50_50", durationMinutes: 180,
    title: "Indie concert at Zorlu PSM", description: "I have one spare ticket. You pay for your ticket, I'll get the drinks.",
    venueName: "Zorlu PSM", venueAddress: "Zorlu Center, Beşiktaş", photos: ["01.png"] },
];

// Requests between demo members. accepted = a match with these chat lines (sender: "host" or "guest").
const REQUESTS = [
  { plan: "sofia-coffee", from: "emre", message: "I can't draw at all, but I'd love to try!" },
  { plan: "sofia-coffee", from: "daniel" },
  { plan: "emre-kebab", from: "zara", message: "Adana is my weakness. Count me in." },
  { plan: "ayse-picnic", from: "marco", message: "I'll bring a speaker and some focaccia." },
  { plan: "omar-food", from: "elif" },
  { plan: "marco-pasta", from: "sofia", message: "Finally someone who takes carbonara seriously." },
  { plan: "can-rooftop", from: "lucia" },
  { plan: "zara-hike", from: "emre", message: "I hike most weekends, happy to join." },
  { plan: "sofia-islands", from: "omar", message: "I can bring my camera for the island." },
  { plan: "can-concert", from: "daniel" },
  {
    plan: "emre-run", from: "lucia", accepted: true, hoursAgo: 20,
    chat: [
      ["host", "Hey Lucia! Glad you're joining. Are you okay with a 7am start?"],
      ["guest", "Hi Emre! Yes, I'm an early bird. Is the pace really relaxed?"],
      ["host", "Totally, about 6 min/km. We can stop whenever you want."],
      ["guest", "Perfect. See you at Bebek Park then 🏃‍♀️"],
    ],
  },
  {
    plan: "elif-wine", from: "daniel", accepted: true, hoursAgo: 30,
    chat: [
      ["host", "Hi Daniel! Have you painted before?"],
      ["guest", "Only walls, honestly 😄"],
      ["host", "That's enough experience. The studio gives us everything."],
      ["guest", "Great, looking forward to it!"],
    ],
  },
  {
    plan: "lucia-brunch", from: "can", accepted: true, hoursAgo: 24 * 5,
    chat: [
      ["guest", "Hey! Brunch sounds great. 11 still works?"],
      ["host", "Yes! I'll book a table by the window."],
      ["guest", "Thanks for today, that place was amazing."],
      ["host", "It was fun! Let's do the jazz club next time."],
    ],
  },
  {
    plan: "marco-football", from: "emre", accepted: true, hoursAgo: 24 * 7,
    chat: [
      ["host", "We need a defender, can you play at the back?"],
      ["guest", "Sure, I'll bring my boots."],
      ["guest", "Good game yesterday! Same time next week?"],
    ],
  },
  { plan: "omar-bursa", from: "zara", cancelled: true },
];

// With the seed user: demo members request their next plans, and two demo hosts accept them.
const TO_SEED_USER = [
  { from: "sofia", planIndex: 0, message: "This sounds like my kind of plan!" },
  { from: "zara", planIndex: 0 },
  { from: "elif", planIndex: 1, message: "Hi! I'd love to join if the spot is still open." },
  { from: "ayse", planIndex: 1 },
  { from: "lucia", planIndex: 2 },
];
const FROM_SEED_USER = [
  { plan: "lucia-jazz", message: "I love live jazz, would be happy to join!" },
  {
    plan: "daniel-games", accepted: true, hoursAgo: 6, unread: 1,
    chat: [
      ["host", "Hey! Do you know Catan or should we start with something easier?"],
      ["guest", "I know Catan, but I always lose 😅"],
      ["host", "Then we'll play Codenames first. See you at 7!"],
    ],
  },
  {
    plan: "zara-cowork", accepted: true, hoursAgo: 3, unread: 2,
    chat: [
      ["guest", "Hi Zara! Is there a good place for lunch nearby?"],
      ["host", "Yes, a great lokanta two streets away."],
      ["host", "I'll save you a seat by the window ☕"],
    ],
  },
];
// Declined because the plan above went to the seed user.
const DECLINED_BY_MATCH = [{ plan: "zara-cowork", from: "ayse" }];

// ---------- helpers ----------

const newObjectId = () =>
  Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + randomBytes(8).toString("hex");

const ageOn = (birth, day) => {
  let age = day.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    day.getUTCMonth() < birth.getUTCMonth() ||
    (day.getUTCMonth() === birth.getUTCMonth() && day.getUTCDate() < birth.getUTCDate());
  return beforeBirthday ? age - 1 : age;
};

const istanbulTime = (days, hour) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, hour - 3, 0, 0));
};

const HOUR = 3600_000;
/**
 * The n-th "later today" slot. Slots stay before midnight in Pakistan (UTC+5), which comes before
 * midnight in Istanbul, so they count as "today" for viewers in either place.
 */
function todaySlot(n) {
  const now = Date.now();
  const d = new Date(now + 5 * HOUR);
  const endOfDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 30) - 5 * HOUR;
  const round = (t) => Math.ceil(t / (15 * 60_000)) * 15 * 60_000;
  const first = round(now + HOUR);
  const step = Math.max(15 * 60_000, Math.min(90 * 60_000, Math.floor((endOfDay - first) / 4 / 60_000) * 60_000));
  const at = first + n * step;
  if (at > endOfDay) return null;
  return new Date(at);
}

const startOf = (when) => ("today" in when ? todaySlot(when.today) : istanbulTime(when.days, when.hour));
const notDeleted = { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] };

// ---------- run ----------

const prisma = new PrismaClient();

async function removeDemo() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: `.demo@${DOMAIN}` } }, select: { id: true } });
  const ids = users.map((user) => user.id);
  if (!ids.length) {
    console.log("No demo data found.");
    return;
  }
  const plans = await prisma.plan.findMany({ where: { organizerId: { in: ids } }, select: { id: true } });
  const planIds = plans.map((plan) => plan.id);
  const matches = await prisma.match.findMany({
    where: { OR: [{ planId: { in: planIds } }, { organizerId: { in: ids } }, { participantId: { in: ids } }] },
    select: { id: true },
  });
  const matchIds = matches.map((match) => match.id);

  // Notifications demo members caused for other people: match notices and "X wants to join" on their plans.
  const outsideRequests = await prisma.planRequest.findMany({
    where: { requesterId: { in: ids }, planId: { notIn: planIds } },
    select: { planId: true, requester: { select: { firstName: true } }, plan: { select: { organizerId: true } } },
  });
  const caused = [
    { link: { in: matchIds.map((id) => `/chat?match=${id}`) } },
    ...outsideRequests.map((r) => ({
      userId: r.plan.organizerId,
      type: "REQUEST_RECEIVED",
      link: `/plan/my-plan/${r.planId}`,
      body: { startsWith: `${r.requester.firstName} wants to join` },
    })),
  ];

  // Views by demo members on other people's plans: take them off those plans' counters.
  const views = await prisma.planView.findMany({
    where: { userId: { in: ids }, planId: { notIn: planIds } },
    select: { planId: true },
  });
  const perPlan = new Map();
  for (const view of views) perPlan.set(view.planId, (perPlan.get(view.planId) ?? 0) + 1);
  for (const [planId, count] of perPlan) {
    await prisma.plan.updateMany({ where: { id: planId, viewCount: { gte: count } }, data: { viewCount: { decrement: count } } });
    await prisma.planView.deleteMany({ where: { planId, userId: { in: ids } } });
  }

  const steps = [
    // First, while the requests and matches that identify them still exist.
    ["notifications", () => prisma.notification.deleteMany({ where: { OR: [{ userId: { in: ids } }, ...caused] } })],
    ["messages", () => prisma.message.deleteMany({ where: { OR: [{ matchId: { in: matchIds } }, { senderId: { in: ids } }] } })],
    ["reports", () => prisma.report.deleteMany({ where: { OR: [{ reporterId: { in: ids } }, { reportedUserId: { in: ids } }, { matchId: { in: matchIds } }] } })],
    ["matches", () => prisma.match.deleteMany({ where: { id: { in: matchIds } } })],
    ["requests", () => prisma.planRequest.deleteMany({ where: { OR: [{ planId: { in: planIds } }, { requesterId: { in: ids } }] } })],
    ["skips", () => prisma.planSkip.deleteMany({ where: { OR: [{ planId: { in: planIds } }, { userId: { in: ids } }] } })],
    ["views", () => prisma.planView.deleteMany({ where: { OR: [{ planId: { in: planIds } }, { userId: { in: ids } }] } })],
    ["blocks", () => prisma.block.deleteMany({ where: { OR: [{ blockerId: { in: ids } }, { blockedId: { in: ids } }] } })],
    ["push devices", () => prisma.pushDevice.deleteMany({ where: { userId: { in: ids } } })],
    ["kyc", () => prisma.kycSubmission.deleteMany({ where: { userId: { in: ids } } })],
    ["plans", () => prisma.plan.deleteMany({ where: { id: { in: planIds } } })],
    ["users", () => prisma.user.deleteMany({ where: { id: { in: ids } } })],
  ];
  for (const [label, run] of steps) {
    const { count } = await run();
    if (count) console.log(`  ${label}: ${count} removed`);
  }
}

async function addDemo() {
  const existing = await prisma.user.count({ where: { email: { endsWith: `.demo@${DOMAIN}` } } });
  if (existing) {
    console.error(`The demo data is already there (${existing} demo users). Use --fresh to add it again, or --remove.`);
    process.exit(1);
  }
  const categories = new Set((await prisma.category.findMany({ select: { key: true } })).map((c) => c.key));
  const missing = [...new Set(PLANS.map((plan) => plan.category))].filter((key) => !categories.has(key));
  if (missing.length) {
    console.error(`Missing categories: ${missing.join(", ")}. Run "npm run seed" on an empty database first.`);
    process.exit(1);
  }
  const taken = await prisma.user.findMany({
    where: { username: { in: USERS.map((u) => `${u.key}.demo`) } },
    select: { username: true },
  });
  if (taken.length) {
    console.error(`Usernames already in use: ${taken.map((u) => u.username).join(", ")}`);
    process.exit(1);
  }

  const now = new Date();
  const ago = (hours) => new Date(now.getTime() - hours * HOUR);
  const hash = await bcrypt.hash(password, 12);

  // Users
  const user = {};
  for (const [index, u] of USERS.entries()) {
    const birthDate = new Date(Date.UTC(u.birth[0], u.birth[1] - 1, u.birth[2]));
    const created = await prisma.user.create({
      data: {
        email: demoEmail(u.key),
        passwordHash: hash,
        firstName: u.firstName,
        lastName: u.lastName,
        username: `${u.key}.demo`,
        gender: u.gender,
        birthDate,
        location: "Istanbul",
        bio: u.bio,
        interests: u.interests,
        socialLinks: u.socialLinks,
        avatar: AV(u.key),
        photos: u.photos.map(IMG),
        emailVerified: true,
        verificationStatus: "VERIFIED",
        profileCompleted: true,
        notifications: {},
        notificationsSeenAt: ago(48),
        createdAt: ago(24 * (30 - index * 2)),
      },
    });
    user[u.key] = { ...created, birthDate };
  }
  console.log(`Users: ${USERS.length}`);

  // Plans
  const plan = {};
  let skippedToday = 0;
  for (const p of PLANS) {
    const startsAt = startOf(p.when);
    if (!startsAt) {
      skippedToday++;
      continue;
    }
    const host = user[p.by];
    plan[p.id] = await prisma.plan.create({
      data: {
        organizerId: host.id,
        category: p.category,
        title: p.title,
        description: p.description,
        startsAt,
        durationMinutes: p.durationMinutes,
        venueName: p.venueName,
        venueAddress: p.venueAddress,
        city: "Istanbul",
        organizerAge: ageOn(host.birthDate, startsAt),
        paymentSplit: p.paymentSplit,
        dressCode: p.dressCode,
        photos: p.photos.map(IMG),
        status: p.status ?? "ACTIVE",
        createdAt: startsAt < now ? new Date(startsAt.getTime() - 4 * 24 * HOUR) : ago(36),
      },
    });
  }
  console.log(`Plans: ${Object.keys(plan).length}` + (skippedToday ? ` (${skippedToday} "today" plans skipped: the day is almost over)` : ""));

  const notify = (userId, type, title, body, link, createdAt, read = false) =>
    prisma.notification.create({ data: { userId, type, title, body, link, createdAt, readAt: read ? createdAt : null } });

  /** One request; accepted ones get a match, chat and notifications like the app makes. */
  async function request({ planRow, host, guest, message, status, hoursAgo = 12, chat, unread = 0 }) {
    const at = ago(hoursAgo + 2);
    const req = await prisma.planRequest.create({
      data: { planId: planRow.id, requesterId: guest.id, status, message, createdAt: at, updatedAt: ago(hoursAgo) },
    });
    const received = notify(host.id, "REQUEST_RECEIVED", "New join request", `${guest.firstName} wants to join "${planRow.title}"`,
      `/plan/my-plan/${planRow.id}`, at, status !== "PENDING");
    if (status === "PENDING" || status === "CANCELLED") return received;
    await received;
    if (status === "REJECTED") {
      return notify(guest.id, "REQUEST_DECLINED", "Plan is taken",
        `"${planRow.title}" found its match. Keep swiping — there are more plans waiting.`, "/discover", ago(hoursAgo), true);
    }

    // ACCEPTED
    const lines = chat ?? [];
    const step = (hoursAgo * HOUR * 0.8) / Math.max(1, lines.length);
    const times = lines.map((_, i) => new Date(now.getTime() - hoursAgo * HOUR + (i + 1) * step));
    const last = lines.at(-1);
    const lastAt = times.at(-1);
    const unreadFrom = lines.length - unread;
    const readUntil = (side) => {
      // The other side's lines after unreadFrom stay unread for this side.
      if (!unread || last?.[0] === side) return lastAt ?? ago(hoursAgo);
      return times[unreadFrom - 1] ?? ago(hoursAgo);
    };
    const match = await prisma.match.create({
      data: {
        planId: planRow.id,
        requestId: req.id,
        organizerId: host.id,
        participantId: guest.id,
        createdAt: ago(hoursAgo),
        lastMessageAt: lastAt ?? null,
        lastMessagePreview: last ? last[1] : null,
        organizerLastReadAt: readUntil("host"),
        participantLastReadAt: readUntil("guest"),
      },
    });
    for (const [i, [who, text]] of lines.entries()) {
      await prisma.message.create({
        data: { matchId: match.id, senderId: (who === "host" ? host : guest).id, kind: "TEXT", text, createdAt: times[i] },
      });
    }
    await notify(guest.id, "REQUEST_ACCEPTED", "It's a match!", `${host.firstName} accepted you for "${planRow.title}". Say hi!`,
      `/chat?match=${match.id}`, ago(hoursAgo), unread === 0);
    return match;
  }

  // Requests between demo members
  let requests = 0;
  let matches = 0;
  for (const r of REQUESTS) {
    const planRow = plan[r.plan];
    if (!planRow) continue;
    const def = PLANS.find((p) => p.id === r.plan);
    await request({
      planRow, host: user[def.by], guest: user[r.from], message: r.message, chat: r.chat, hoursAgo: r.hoursAgo,
      status: r.accepted ? "ACCEPTED" : r.cancelled ? "CANCELLED" : "PENDING",
    });
    requests++;
    if (r.accepted) {
      matches++;
      if (planRow.status === "ACTIVE") await prisma.plan.update({ where: { id: planRow.id }, data: { status: "MATCHED" } });
    }
  }

  // The seed user, if there is one
  const seedUser = await prisma.user.findFirst({
    where: { email: seedUserEmail, role: "USER", ...notDeleted },
    select: { id: true, firstName: true },
  });
  let linked = false;
  if (seedUser) {
    linked = true;
    const theirPlans = await prisma.plan.findMany({
      where: { organizerId: seedUser.id, status: "ACTIVE", startsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
      take: 3,
      select: { id: true, title: true },
    });
    for (const r of TO_SEED_USER) {
      const planRow = theirPlans[r.planIndex];
      if (!planRow) continue;
      await request({ planRow, host: seedUser, guest: user[r.from], message: r.message, status: "PENDING", hoursAgo: 1 + r.planIndex * 3 });
      requests++;
    }
    for (const r of FROM_SEED_USER) {
      const planRow = plan[r.plan];
      if (!planRow) continue;
      const def = PLANS.find((p) => p.id === r.plan);
      await request({
        planRow, host: user[def.by], guest: seedUser, message: r.message, chat: r.chat, hoursAgo: r.hoursAgo ?? 5,
        unread: r.unread, status: r.accepted ? "ACCEPTED" : "PENDING",
      });
      requests++;
      if (r.accepted) {
        matches++;
        await prisma.plan.update({ where: { id: planRow.id }, data: { status: "MATCHED" } });
      }
    }
    for (const r of DECLINED_BY_MATCH) {
      const planRow = plan[r.plan];
      if (!planRow) continue;
      const def = PLANS.find((p) => p.id === r.plan);
      await request({ planRow, host: user[def.by], guest: user[r.from], status: "REJECTED", hoursAgo: 4 });
      requests++;
    }
  }
  console.log(`Requests: ${requests}, matches with chat: ${matches}`);

  // Views: a few demo members looked at each live plan (and at the seed user's plans)
  const keys = USERS.map((u) => u.key);
  const viewTargets = Object.entries(plan)
    .filter(([, p]) => p.status !== "CANCELLED")
    .map(([id, p]) => ({ planId: p.id, exclude: PLANS.find((d) => d.id === id).by }));
  if (seedUser) {
    const theirs = await prisma.plan.findMany({ where: { organizerId: seedUser.id, status: "ACTIVE" }, select: { id: true }, take: 10 });
    viewTargets.push(...theirs.map((p) => ({ planId: p.id, exclude: null })));
  }
  let viewRows = 0;
  for (const [index, target] of viewTargets.entries()) {
    const viewers = keys.filter((k) => k !== target.exclude).slice(index % 4, (index % 4) + 3 + (index % 5));
    const existingViews = await prisma.planView.findMany({
      where: { planId: target.planId, userId: { in: viewers.map((k) => user[k].id) } },
      select: { userId: true },
    });
    const seen = new Set(existingViews.map((v) => v.userId));
    const rows = viewers.filter((k) => !seen.has(user[k].id)).map((k, i) => ({ planId: target.planId, userId: user[k].id, createdAt: ago(1 + i * 2) }));
    if (!rows.length) continue;
    await prisma.planView.createMany({ data: rows });
    await prisma.plan.update({ where: { id: target.planId }, data: { viewCount: { increment: rows.length } } });
    viewRows += rows.length;
  }
  console.log(`Plan views: ${viewRows}`);

  // A welcome announcement for each demo member, so their bell is not empty
  await prisma.notification.createMany({
    data: Object.values(user).map((u) => ({
      userId: u.id, type: "KYC_APPROVED", title: "You're verified",
      body: "Your selfie check passed. You can now create plans and send requests.", link: "/discover",
      createdAt: u.createdAt, readAt: u.createdAt,
    })),
  });

  console.log(`\nDone. Demo logins: ${USERS.map((u) => demoEmail(u.key)).join(", ")}`);
  console.log("Password: DEMO_USER_PASSWORD in .env (or SEED_USER_PASSWORD if that one is not set).");
  console.log(linked ? "The seed user got requests and two chats from demo members." : "The seed user was not found, so only demo members are linked.");
}

try {
  if (REMOVE || FRESH) {
    console.log("Removing demo data…");
    await removeDemo();
  }
  if (!REMOVE) await addDemo();
} finally {
  await prisma.$disconnect();
}
