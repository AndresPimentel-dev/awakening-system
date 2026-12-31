export const TEMPO_PHASES = ["eccentric", "pause", "concentric"] as const;

export type TempoPhase = (typeof TEMPO_PHASES)[number];

export interface TempoDurations {
  eccentric: number;
  pause: number;
  concentric: number;
}

export interface TempoClock {
  phase: TempoPhase;
  remainingSeconds: number;
  running: boolean;
}

export function startTempoClock(durations: TempoDurations): TempoClock | null {
  const phase = TEMPO_PHASES.find((item) => durations[item] > 0);
  return phase ? { phase, remainingSeconds: durations[phase], running: true } : null;
}

export function advanceTempoClock(clock: TempoClock, durations: TempoDurations): TempoClock {
  if (!clock.running) return clock;
  if (clock.remainingSeconds > 1) {
    return { ...clock, remainingSeconds: clock.remainingSeconds - 1 };
  }

  const phaseIndex = TEMPO_PHASES.indexOf(clock.phase);
  for (let offset = 1; offset <= TEMPO_PHASES.length; offset += 1) {
    const phase = TEMPO_PHASES[(phaseIndex + offset) % TEMPO_PHASES.length];
    if (phase && durations[phase] > 0) {
      return { phase, remainingSeconds: durations[phase], running: true };
    }
  }
  return { ...clock, remainingSeconds: 0, running: false };
}

export function formatTempo(durations: TempoDurations): string {
  return `${durations.eccentric}-${durations.pause}-${durations.concentric}`;
}
