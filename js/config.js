// All tunable numbers. Settings screen may override any of these.
export const DEFAULTS = {
  timeLimitSec: 90, mikiriSecPerLevel: 10,
  baseHp: 3, hpPerLevel: 1, baseHints: 2, baseHeals: 0, baseCharmsPerWeek: 1,
  xpPerCorrect: 10, recencyFullDays: 3, recencyMinFactor: 0.25,
  xpCurve: { base: 40, step: 2 }, pointsPerLevel: 1,
  explainXpBase: 2, explainXpPerChie: 2, retryBonusBase: 10, retryBonusPerKioku: 5, xpPerChie: 0.05,
  normalHp: 1, strongHp: 2, guardianHp: 3, bossHp: 5, strongXpMult: 1.5, knownXpMult: 1.3, // enemy HP = right answers needed
  comboMultCap: 4, enemiesPerRun: 5, bossQuestions: 5, redEnemyHits: 2,
  affinityRed: 0.5, affinityGreen: 0.8, affinityMinAnswers: 3,
  dailyQuestCount: 3, dailyQuestXp: 15, bossClearXp: 50, targetLevel: 99,
  battleDate: "2027-03-31", gameName: "基本情報RPG", maouName: "魔王ビットロード",
};
// The player's strength, the same for everyone (there is no stat screen; old points stay in the save, unused).
export const STATS = { tairyoku: 2, hint: 5, kaifuku: 2, mikiri: 6, kyusoku: 2, chie: 5, kioku: 5 };
export function makeConfig(overrides = {}) {
  return { ...DEFAULTS, ...overrides, xpCurve: { ...DEFAULTS.xpCurve, ...(overrides.xpCurve || {}) } };
}
