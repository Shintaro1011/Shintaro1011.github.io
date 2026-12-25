// Question clock that stops while the app is closed or the player is at home.
// pausedLeft (ms) is saved with the run so it survives a reload.

export function pauseClock(run, now) {
  if (!run || !run.question || run.answeredInfo || run.pausedLeft != null) return run;
  run.pausedLeft = Math.max(0, run.deadline - now);
  return run;
}

export function resumeClock(run, now, fullMs) {
  if (!run || !run.question || run.answeredInfo) return run;
  run.deadline = now + (run.pausedLeft != null ? run.pausedLeft : fullMs);
  delete run.pausedLeft;
  return run;
}
