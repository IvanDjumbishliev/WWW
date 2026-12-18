import { PrismaClient } from '@prisma/client';
import { isAccessibility } from '../src/lib/accessibility';
import { expandedCatalog, type CatalogQuestion } from './catalog';
import { starterCatalog } from './catalog/starter';
import { validateCatalog } from './catalog/validate';

const db = new PrismaClient();

async function verify() {
  const expected = [...starterCatalog, ...expandedCatalog];
  const published = await db.question.findMany({
    where: { published: true, id: { in: expected.map(({ id }) => id) } },
    include: { versions: { orderBy: { revision: 'desc' }, take: 1, include: { answers: { include: { aliases: true } } } } },
  });
  const live: CatalogQuestion[] = published.flatMap(({ id, category, subcategory, difficulty, accessibility, versions }) =>
    versions.map(({ prompt, sources, answers }) => ({
      id,
      category,
      subcategory,
      difficulty,
      accessibility: isAccessibility(accessibility) ? accessibility : undefined,
      prompt,
      sources,
      answers: answers.sort((a, b) => a.points - b.points).map(({ canonical, points, aliases }) => ({
        canonical,
        points,
        aliases: aliases.map(({ normalized, precise }) => precise ?? normalized),
      })),
    })));
  const problems = validateCatalog(live, 2);
  for (const question of published) {
    if (!isAccessibility(question.accessibility)) problems.push(`${question.id}: invalid accessibility ${question.accessibility}`);
  }
  if (live.length !== expected.length) problems.push(`Expected ${expected.length} published seed entries, got ${live.length}.`);
  if (problems.length) throw new Error(problems.join('\n'));
  console.log(`Validated ${live.length} active seed questions and ${live.reduce((sum, item) => sum + item.answers.length, 0)} canonical answers for Pressure Party.`);
}

verify().catch((error: unknown) => { console.error(error); process.exitCode = 1; })
  .finally(() => db.$disconnect());
