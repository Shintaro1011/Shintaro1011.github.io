// タワー: one enemy per floor, no question limit, until HP runs out.
// state.tower = { best: highest floor reached, run: a climb left at home (null when none) }.
// While climbing, the climb lives in state.run like a quest; leaving parks it in state.tower.run,
// so quests and revenge can be played in between.

export const GUARDIAN_EVERY = 10;
export const isGuardianFloor = (floor) => floor % GUARDIAN_EVERY === 0;

// Strong enemies (exam-style questions) get more likely every 10 floors.
export const strongChance = (floor) => Math.min(0.6, Math.round(10 * (0.1 + 0.1 * Math.floor((floor - 1) / GUARDIAN_EVERY))) / 10);

export const guardianHeal = (hp, max) => Math.min(max, hp + 1);

export function parkTower(state) {
  if (!state.run || !state.run.tower) return state;
  return { ...state, run: null, tower: { ...state.tower, run: { ...state.run, atHome: true } } };
}

export function unparkTower(state) {
  if (state.run || !state.tower || !state.tower.run) return state;
  return { ...state, run: state.tower.run, tower: { ...state.tower, run: null } };
}

export const finishTower = (tower, floor) => ({ best: Math.max((tower && tower.best) || 0, floor), run: null });
