import { PrismaClient } from '@prisma/client';
import { classifyAccessibility } from '../src/lib/accessibility';
import { expandedCatalog } from './catalog';
import sportsNameCorrections from './catalog/sports-name-corrections.json';
import { starterCatalog } from './catalog/starter';
import { currentAward } from './catalog/scoring-edition';
import { validateCatalog } from './catalog/validate';
import { normalize, normalizeAnswer } from '../src/lib/scoring';

const db = new PrismaClient();

async function seed() {
  const bank = [...starterCatalog, ...expandedCatalog];
  const problems = validateCatalog(bank);
  if (problems.length) throw new Error(problems.join('\n'));

  const existing = new Map((await db.question.findMany({
    select: { id: true, accessibility: true, versions: { orderBy: { revision: 'desc' }, take: 1, select: { revision: true } } },
  })).map((question) => [question.id, { revision: question.versions[0]?.revision, accessibility: question.accessibility }]));
  const revised = new Set([
    ...starterCatalog.map(({ id }) => id), 'dex-gen-1', 'dex-type-poison',
    'dex-ability-poison-point', 'dex-ability-rivalry',
    'dex-gen-2', 'dex-gen-3', 'oscar-best-picture-1990', 'nobel-physics-1920',
    ...Object.keys(sportsNameCorrections.questions),
  ]);
  for (const item of bank) {
    const { id, prompt, sources, answers, ...metadata } = item;
    const accessibility = classifyAccessibility(item);
    const current = existing.get(id);
    const revision = current?.revision;
    const currentRevision = revised.has(id) ? 2 : 1;
    if (current && current.accessibility !== accessibility) {
      await db.question.update({ where: { id }, data: { accessibility } });
    }
    if (revision !== undefined && revision >= currentRevision) continue;
    const versioned = {
      revision: currentRevision,
      prompt, sources,
      answers: { create: answers.map(({ canonical, aliases, points }) => ({
        canonical, normalized: normalize(canonical), points: currentAward(id, canonical, points),
        aliases: { create: aliases.map((alias) => ({ normalized: normalize(alias), precise: normalizeAnswer(alias) })) },
      })) },
    };
    if (existing.has(id)) {
      await db.questionVersion.upsert({
        where: { questionId_revision: { questionId: id, revision: currentRevision } }, update: {},
        create: { questionId: id, ...versioned },
      });
    } else {
      await db.question.upsert({
        where: { id }, update: {},
        create: { id, ...metadata, accessibility, versions: { create: versioned } },
      });
    }
  }
  console.log(`Validated ${bank.length} questions and ${bank.reduce((total, item) => total + item.answers.length, 0)} canonical answers.`);
}

seed().catch((error: unknown) => { console.error(error); process.exitCode = 1; })
  .finally(() => db.$disconnect());
