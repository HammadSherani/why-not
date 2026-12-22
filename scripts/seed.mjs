// Fills an EMPTY database with a ready-to-use starting point:
//   - the admin (ADMIN_EMAIL / ADMIN_PASSWORD, same rules as seed-admin.mjs)
//   - the plan categories and profile interests
//   - one verified demo user (SEED_USER_EMAIL, default naveedabbasi8651@gmail.com) with 10 upcoming plans
//
//   npm run seed            only runs on an empty database
//   npm run seed -- --reset DELETES EVERY RECORD in every collection first, then seeds
//
// Reads from .env:
//   DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD       required
//   SEED_USER_PASSWORD                              required (the demo user's login password)
//   SEED_USER_EMAIL, ADMIN_FIRST_NAME, ADMIN_LAST_NAME  optional
//   CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET  optional but recommended: the demo photos are
//     uploaded into the user's own Cloudinary folder, so the app treats them as the user's uploads
//     (they can be kept, replaced or deleted from the app). Without Cloudinary the photos point at
//     /public/assets and editing them in the app will ask for new uploads.
//
// --reset does not touch Cloudinary: images of the deleted accounts stay there.
import { createHash, randomBytes } from "crypto";
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RESET = process.argv.includes("--reset");

// ---------- settings ----------

const namePattern = /^\p{L}[\p{L}\p{M}]*( [\p{L}\p{M}]+)*$/u;
const name = (label) =>
  z.string().trim().min(1).max(50).regex(namePattern, `${label} may only contain letters and spaces`);
const password = (label) =>
  z
    .string({ error: `${label} is missing in .env` })
    .min(8, `${label} must be at least 8 characters`)
    .max(72, `${label} must be at most 72 characters`)
    .regex(/[A-Za-z]/, `${label} must contain a letter`)
    .regex(/[0-9]/, `${label} must contain a number`);
const email = (label) =>
  z.string({ error: `${label} is missing in .env` }).trim().toLowerCase().email(`${label} is not a valid email`);

const parsed = z
  .object({
    adminEmail: email("ADMIN_EMAIL"),
    adminPassword: password("ADMIN_PASSWORD"),
    adminFirstName: name("ADMIN_FIRST_NAME").default("Admin"),
    adminLastName: name("ADMIN_LAST_NAME").default("WhyNot"),
    userEmail: email("SEED_USER_EMAIL").default("naveedabbasi8651@gmail.com"),
    userPassword: password("SEED_USER_PASSWORD"),
  })
  .refine((v) => v.adminEmail !== v.userEmail, { message: "SEED_USER_EMAIL must differ from ADMIN_EMAIL" })
  .safeParse({
    adminEmail: process.env.ADMIN_EMAIL,
    adminPassword: process.env.ADMIN_PASSWORD,
    adminFirstName: process.env.ADMIN_FIRST_NAME || undefined,
    adminLastName: process.env.ADMIN_LAST_NAME || undefined,
    userEmail: process.env.SEED_USER_EMAIL || undefined,
    userPassword: process.env.SEED_USER_PASSWORD,
  });

if (!parsed.success) {
  console.error(parsed.error.issues.map((issue) => issue.message).join("\n"));
  process.exit(1);
}
const cfg = parsed.data;

// ---------- data ----------

const CATEGORIES = [
  { key: "HIKING", name: "Hiking", icon: "Mountain" },
  { key: "DINNER", name: "Dinner", icon: "Utensils" },
  { key: "COFFEE", name: "Coffee", icon: "Coffee" },
  { key: "SPORTS", name: "Sports", icon: "Dumbbell" },
  { key: "WINE", name: "Wine", icon: "Wine" },
  { key: "MUSIC", name: "Music", icon: "Music2" },
  { key: "PARK", name: "Park", icon: "Trees" },
  { key: "TRAVEL", name: "Travel", icon: "Plane" },
  { key: "PICNIC", name: "Picnic", icon: "Sun" },
  { key: "NIGHTLIFE", name: "Nightlife", icon: "MoonStar" },
  { key: "BIKE", name: "Bike", icon: "motorbike" },
];

const INTERESTS = [
  { key: "MUSIC", name: "Music", icon: "Music2" },
  { key: "TRAVEL", name: "Travel", icon: "Plane" },
  { key: "SPORTS", name: "Sports", icon: "Trophy" },
  { key: "GYM", name: "Gym", icon: "Dumbbell" },
  { key: "GAMES", name: "Games", icon: "Gamepad2" },
  { key: "MOVIE", name: "Movie", icon: "Clapperboard" },
  { key: "FOOD", name: "Food", icon: "UtensilsCrossed" },
  { key: "TECHNOLOGY", name: "Technology", icon: "Cpu" },
  { key: "ART_DESIGN", name: "Art & Design", icon: "Palette" },
];

const USER = {
  firstName: "Naveed",
  lastName: "Abbasi",
  username: "naveedabbasi",
  gender: "MALE",
  birthDate: new Date(Date.UTC(2000, 2, 15)),
  location: "Istanbul",
  bio: "Coffee first, then anything. Always up for a good walk, a new restaurant or a weekend trip.",
  interests: ["Travel", "Technology", "Food", "Music"],
  avatar: "public/assets/face-images/5.png",
};

const IMG = "public/assets/website-images";
// days from now, local hour in Istanbul (UTC+3)
const PLANS = [
  {
    category: "DINNER", days: 2, hour: 20, durationMinutes: 120, paymentSplit: "SPLIT_50_50", dressCode: "Smart casual",
    title: "Dinner at a meyhane in Beyoğlu",
    description: "Small plates, good talk and a slow evening. Looking for someone who likes trying new food.",
    venueName: "Asmalı Cavit", venueAddress: "Asmalı Mescit, Beyoğlu", photos: [`${IMG}/h-1.png`],
  },
  {
    category: "COFFEE", days: 3, hour: 11, durationMinutes: 60, paymentSplit: "I_PAY",
    title: "Morning coffee in Karaköy",
    description: "Flat white and a quick chat before the day starts. The coffee is on me.",
    venueName: "Karabatak", venueAddress: "Kara Ali Kaptan Sk. 7, Karaköy", photos: [`${IMG}/h-2.png`],
  },
  {
    category: "HIKING", days: 5, hour: 8, durationMinutes: 300, paymentSplit: "PREFER_NOT_TO_SAY", dressCode: "Hiking shoes",
    title: "Belgrad Forest morning hike",
    description: "An easy 10 km loop through the forest. Bring water and comfortable shoes, we start early.",
    venueName: "Belgrad Ormanı Neşetsuyu entrance", venueAddress: "Sarıyer", photos: [`${IMG}/c-2.png`],
  },
  {
    category: "SPORTS", days: 6, hour: 18, durationMinutes: 90, paymentSplit: "SPLIT_50_50", dressCode: "Sportswear",
    title: "Beach volleyball at sunset",
    description: "Casual game, no pros needed. We just need one more player to make the teams even.",
    venueName: "Caddebostan Beach", venueAddress: "Caddebostan, Kadıköy", photos: [`${IMG}/h-4.png`],
  },
  {
    category: "PICNIC", days: 8, hour: 14, durationMinutes: 180, paymentSplit: "SPLIT_50_50",
    title: "Picnic at Emirgan Park",
    description: "Blanket, fruit and some snacks under the trees. Bring something small to share.",
    venueName: "Emirgan Korusu", venueAddress: "Emirgan, Sarıyer", photos: [`${IMG}/h-5.png`],
  },
  {
    category: "TRAVEL", days: 10, hour: 9, durationMinutes: 600, paymentSplit: "SPLIT_50_50",
    title: "Day trip to the Princes' Islands",
    description: "Ferry from Kabataş, a long walk around Büyükada and lunch by the sea. Back before dark.",
    venueName: "Kabataş ferry pier", venueAddress: "Kabataş, Beşiktaş", photos: [`${IMG}/h-6.png`],
  },
  {
    category: "PARK", days: 12, hour: 16, durationMinutes: 120, paymentSplit: "YOU_PAY",
    title: "Boat ride and walk at Yıldız Park",
    description: "A slow walk through the park and a short boat ride on the lake. Perfect for a sunny afternoon.",
    venueName: "Yıldız Parkı", venueAddress: "Yıldız, Beşiktaş", photos: [`${IMG}/Frame 2147226491.png`],
  },
  {
    category: "WINE", days: 14, hour: 19, durationMinutes: 120, paymentSplit: "SPLIT_50_50", dressCode: "Smart casual",
    title: "Wine tasting by the Bosphorus",
    description: "Trying a few local wines with a view of the water. No expert knowledge needed.",
    venueName: "Sensus Wine Bar", venueAddress: "Galata, Beyoğlu", photos: [`${IMG}/c-1.png`],
  },
  {
    category: "COFFEE", days: 16, hour: 15, durationMinutes: 90, paymentSplit: "SPLIT_50_50",
    title: "Turkish coffee and backgammon",
    description: "A cup of Turkish coffee and a few rounds of tavla. I can teach you if you've never played.",
    venueName: "Çorlulu Ali Paşa Medresesi", venueAddress: "Beyazıt, Fatih", photos: [`${IMG}/c-3.png`],
  },
  {
    category: "HIKING", days: 20, hour: 7, durationMinutes: 360, paymentSplit: "PREFER_NOT_TO_SAY", dressCode: "Hiking shoes",
    title: "Polonezköy trail and village breakfast",
    description: "A green trail in Polonezköy, then a big village breakfast. A car ride from the city, I can drive.",
    venueName: "Polonezköy Nature Park", venueAddress: "Polonezköy, Beykoz", photos: [`${IMG}/Frame 2147226491.png`, `${IMG}/c-2.png`],
  },
];

// ---------- Cloudinary (same folder layout as src/server/cloudinary.ts) ----------

const cloud = {
  name: process.env.CLOUDINARY_CLOUD_NAME,
  key: process.env.CLOUDINARY_API_KEY,
  secret: process.env.CLOUDINARY_API_SECRET,
};
const hasCloudinary = Boolean(cloud.name && cloud.key && cloud.secret);

function sign(params) {
  const toSign = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join("&");
  return createHash("sha1").update(toSign + cloud.secret).digest("hex");
}

/** Uploads a local file into whynot/users/<id>/<kind>, or falls back to its /public URL. */
async function photo(file, userId, kind) {
  if (!hasCloudinary) {
    const url = "/" + path.relative(path.join(ROOT, "public"), path.join(ROOT, file)).split(path.sep).join("/");
    return { url: encodeURI(url), publicId: `seed/${path.basename(file)}` };
  }
  const params = { folder: `whynot/users/${userId}/${kind}`, timestamp: Math.floor(Date.now() / 1000), type: "upload" };
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.append(key, String(value));
  form.append("api_key", cloud.key);
  form.append("signature", sign(params));
  form.append("file", new Blob([await readFile(path.join(ROOT, file))]), path.basename(file));

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud.name}/image/upload`, { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
      return { url: body.secure_url, publicId: body.public_id };
    } catch (error) {
      if (attempt >= 3) throw new Error(`Could not upload ${file} to Cloudinary: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

// ---------- helpers ----------

/** A MongoDB ObjectId: 4-byte timestamp + 8 random bytes, as 24 hex chars. */
const newObjectId = () =>
  Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + randomBytes(8).toString("hex");

const ageOn = (birth, day) => {
  let age = day.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    day.getUTCMonth() < birth.getUTCMonth() ||
    (day.getUTCMonth() === birth.getUTCMonth() && day.getUTCDate() < birth.getUTCDate());
  return beforeBirthday ? age - 1 : age;
};

/** `days` from today at `hour` o'clock Istanbul time (UTC+3, no DST). */
const istanbulTime = (days, hour) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, hour - 3, 0, 0));
};

// ---------- run ----------

const prisma = new PrismaClient();
// Every model: --reset empties all of them (documents only; indexes stay).
const MODELS = [
  "message", "match", "planRequest", "planSkip", "plan", "block", "report", "kycSubmission", "notification",
  "pushDevice", "adminAction", "otpCode", "rateLimit", "category", "interest", "user",
];

try {
  const userCount = await prisma.user.count();
  if (userCount > 0 && !RESET) {
    console.error(
      `The database already has ${userCount} user(s). Run "npm run seed -- --reset" to DELETE ALL DATA and seed again,\n` +
        'or "npm run seed:admin" to only create/update the admin.'
    );
    process.exit(1);
  }

  // Photos are uploaded before anything is deleted, so a Cloudinary failure leaves the database as it was.
  // The user's id is chosen up front because it is part of the Cloudinary folder.
  const userId = newObjectId();
  if (!hasCloudinary) console.warn("Cloudinary is not set in .env: photos will point at /public/assets.");
  else console.log("Uploading photos to Cloudinary…");
  const avatar = await photo(USER.avatar, userId, "profile");
  const planPhotos = await Promise.all(PLANS.map((plan) => Promise.all(plan.photos.map((file) => photo(file, userId, "plan")))));

  if (RESET) {
    console.log("Deleting all data…");
    for (const model of MODELS) {
      const { count } = await prisma[model].deleteMany({});
      if (count) console.log(`  ${model}: ${count} deleted`);
    }
  }

  await prisma.category.createMany({ data: CATEGORIES.map((item, sortOrder) => ({ ...item, sortOrder })) });
  await prisma.interest.createMany({ data: INTERESTS.map((item, sortOrder) => ({ ...item, sortOrder })) });
  console.log(`Categories: ${CATEGORIES.length}, interests: ${INTERESTS.length}`);

  const [adminHash, userHash] = await Promise.all([bcrypt.hash(cfg.adminPassword, 12), bcrypt.hash(cfg.userPassword, 12)]);

  await prisma.user.create({
    data: {
      email: cfg.adminEmail,
      passwordHash: adminHash,
      firstName: cfg.adminFirstName,
      lastName: cfg.adminLastName,
      username: "admin",
      role: "ADMIN",
      emailVerified: true,
      profileCompleted: true,
      verificationStatus: "VERIFIED",
      notifications: {},
    },
  });
  console.log("Admin created");

  await prisma.user.create({
    data: {
      id: userId,
      email: cfg.userEmail,
      passwordHash: userHash,
      firstName: USER.firstName,
      lastName: USER.lastName,
      username: USER.username,
      gender: USER.gender,
      birthDate: USER.birthDate,
      location: USER.location,
      bio: USER.bio,
      interests: USER.interests,
      emailVerified: true,
      profileCompleted: true,
      verificationStatus: "VERIFIED",
      avatar,
      notifications: {},
    },
  });
  console.log("User created");

  for (const [index, plan] of PLANS.entries()) {
    const { days, hour, photos: _files, ...fields } = plan;
    const startsAt = istanbulTime(days, hour);
    await prisma.plan.create({
      data: {
        ...fields,
        organizerId: userId,
        city: USER.location,
        organizerAge: ageOn(USER.birthDate, startsAt),
        startsAt,
        photos: planPhotos[index],
        status: "ACTIVE",
      },
    });
    console.log(`  plan ${index + 1}/${PLANS.length}: ${plan.title}`);
  }

  console.log(`\nDone. Admin: ${cfg.adminEmail}  User: ${cfg.userEmail} (password = SEED_USER_PASSWORD in .env)`);
} finally {
  await prisma.$disconnect();
}
