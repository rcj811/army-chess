export default async (p, save) => {
  const only = process.env.ONLY, go = async (n, f, x) => { if (!only || n.includes(only)) { console.time(n); save(n + '.webp', await f(), x); console.timeEnd(n); } };
  for (const k of [1, 2]) await go('buoy' + k, () => p.evaluate(k => buoy(k), k));
  for (const k of ['mackerel', 'tuna', 'snapper', 'tang', 'azure', 'shark', 'hammer']) await go(k, () => p.evaluate(k => fish(k), k));
  await go('turtle', () => p.evaluate(() => turtle())); await go('jelly', () => p.evaluate(() => jelly()));
  await go('kelp1', () => p.evaluate(() => kelp('SeaweedA'))); await go('kelp2', () => p.evaluate(() => kelp('SeaweedB')));
  await go('sea-wide', () => p.evaluate(() => sea(1920, 1000, false)), `.convert('RGB')`); await go('sea-tall', () => p.evaluate(() => sea(860, 1500, true)), `.convert('RGB')`);
};
