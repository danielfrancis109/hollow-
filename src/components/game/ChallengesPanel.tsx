import {
  dailyChallenges,
  dayKey,
  weekKey,
  weeklyChallenges,
  MAX_DAILY_SETS,
  type ChallengeDef,
} from "@/game/challenges";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { Gauge } from "@/components/game/ui";

/** Daily + weekly objective board, reusable inside any page or tab. */
export function ChallengesPanel() {
  const { profile, update } = useProfile();
  if (!profile) return null;

  const dk = dayKey();
  const wk = weekKey();
  const ch = profile.challenges;
  const daily = ch.dayKey === dk ? ch.daily : {};
  const sameDay = ch.dayKey === dk;
  const set = sameDay ? (ch.dailySet ?? 0) : 0;
  const rerolls = sameDay ? (ch.rerolls ?? 0) : 0;
  const refreshesLeft = MAX_DAILY_SETS - 1 - rerolls;
  const weekly = ch.weekKey === wk ? ch.weekly : {};

  const refresh = () =>
    update((p) => ({
      ...p,
      challenges: {
        ...p.challenges,
        dayKey: dk,
        weekKey: wk,
        daily: {},
        dailySet: (set + 1) % MAX_DAILY_SETS,
        rerolls: rerolls + 1,
      },
    }));

  const claim = (c: ChallengeDef) =>
    update((p) => ({
      ...p,
      coins: p.coins + c.reward,
      challenges: {
        ...p.challenges,
        dayKey: dk,
        weekKey: wk,
        claimed: [...(p.challenges.claimed ?? []), c.id],
      },
    }));

  const row = (c: ChallengeDef, progress: number) => {
    const done = progress >= c.target;
    const claimed = (ch.claimed ?? []).includes(c.id);
    const pct = Math.min(100, (progress / c.target) * 100);
    return (
      <li key={c.id} className="hr-panel p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">{c.name}</span>
          <span className="font-mono text-[11px] text-chart-4">{c.reward.toLocaleString()}g</span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{c.desc}</p>
        <Gauge value={pct} max={100} variant="xp" height="h-2.5" className="mt-2" />
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-[11px] text-muted-foreground">
            {Math.min(progress, c.target).toLocaleString()}/{c.target.toLocaleString()}
          </span>
          <Button size="sm" disabled={!done || claimed} onClick={() => claim(c)}>
            {claimed ? "Claimed" : done ? "Claim" : "In progress"}
          </Button>
        </div>
      </li>
    );
  };

  return (
    <div>
      <p className="text-xs text-muted-foreground">
        Progress banks at the end of every run. Dailies reset each day, weeklies each week.
      </p>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">
          Daily · set {set + 1}/{MAX_DAILY_SETS}
        </h2>
        <Button size="sm" variant="outline" disabled={refreshesLeft <= 0} onClick={refresh}>
          {refreshesLeft > 0 ? `Refresh (${refreshesLeft} left)` : "No refreshes left"}
        </Button>
      </div>
      <ul className="mt-2 space-y-2">
        {dailyChallenges(dk, set).map((c) => row(c, daily[c.id] ?? 0))}
      </ul>

      <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-primary">Weekly</h2>
      <ul className="mt-2 space-y-2">
        {weeklyChallenges(wk).map((c) => row(c, weekly[c.id] ?? 0))}
      </ul>
    </div>
  );
}
