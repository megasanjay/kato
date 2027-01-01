// Makes sure today and the next two days have an affirmation, written by an
// OpenRouter model, and deletes ones older than 60 days. Pass --dry-run to
// print new affirmations without changing the database.
import "dotenv/config";
import dayjs from "dayjs";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { writeAffirmations } from "../server/utils/affirmation";

const DAYS_AHEAD = 2;
const KEEP_DAYS = 60;

const dryRun = process.argv.includes("--dry-run");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Capture the current date once so generation stays consistent within a run.
const now = dayjs();

const generateMissing = async () => {
  const dates = Array.from({ length: DAYS_AHEAD + 1 }, (_, offset) =>
    now.add(offset, "day").format("YYYY-MM-DD"),
  );

  const existing = await prisma.affirmation.findMany({
    select: { affirmation: true, date: true },
  });

  const missing = dates.filter(
    (date) => !existing.some((entry) => entry.date === date),
  );

  if (missing.length === 0) {
    console.log("Every upcoming day already has an affirmation");

    return;
  }

  const affirmations = await writeAffirmations(
    missing.length,
    existing.map((entry) => entry.affirmation),
  );

  const data = missing.map((date, index) => ({
    date,
    affirmation: affirmations[index]!,
  }));

  for (const { date, affirmation } of data) {
    console.log(`${date}: ${affirmation}`);
  }

  if (!dryRun) {
    await prisma.affirmation.createMany({ data });
  }
};

const deleteOld = async () => {
  const cutoff = now.subtract(KEEP_DAYS, "day").format("YYYY-MM-DD");
  const where = { date: { lt: cutoff } };

  if (dryRun) {
    const count = await prisma.affirmation.count({ where });
    console.log(`Dry run: would delete ${count} old affirmations`);

    return;
  }

  const { count } = await prisma.affirmation.deleteMany({ where });
  console.log(`Deleted ${count} old affirmations`);
};

const main = async () => {
  await generateMissing();
  await deleteOld();

  process.exit(0);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
