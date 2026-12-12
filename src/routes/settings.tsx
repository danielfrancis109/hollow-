import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { defaultProfile, saveProfile } from "@/game/storage";
import { resetMerge } from "@/game/merge";
import { resetCollection } from "@/game/collection";
import { resetChallenge } from "@/game/energyChallenge";
import { useProfile } from "@/hooks/use-profile";
import { PageBackdrop } from "@/components/game/ui";
import { DIFFS, loadDiff, saveDiff, type DiffId } from "@/game/difficulty";
import { PlayOptions } from "@/components/game/PlayOptions";
import { NATIVE } from "@/lib/native";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Hollow Run" },
      {
        name: "description",
        content:
          "Manage your Hollow Run account: see the signed-in email, sign out to switch accounts, and wipe all campaign, weapon and survival progress.",
      },
      { property: "og:title", content: "Settings — Hollow Run" },
      {
        property: "og:description",
        content: "Account details and a full progress reset for Hollow Run.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsScreen,
});

type ResetId = "mini" | "main" | "all";

const RESETS: { id: ResetId; label: string; what: string; keeps: string; warn: string }[] = [
  {
    id: "mini",
    label: "Reset Mini-Game Progress",
    what: "Deletes only the Hollow Bazaar: energy, the merge board, Supply Crates, Requests and purchased Request slots, gems, relic shards, family unlocks, Merge Goals and every merge count.",
    keeps: "Keeps campaign, hero, companions, upgrades, stages and achievements.",
    warn: "All merge mini-game progress will be deleted.",
  },
  {
    id: "main",
    label: "Reset Main Game Progress",
    what: "Deletes only the main game: hero level, coins, weapons and forms, relics, upgrades, campaign stars, chests, boons, challenges and every high score.",
    keeps: "Keeps all merge mini-game progress.",
    warn: "All main game progress will be deleted.",
  },
  {
    id: "all",
    label: "Reset All Progress",
    what: "Deletes everything: the main game and the merge mini-game together.",
    keeps: "Nothing is kept — this is a completely fresh account.",
    warn: "Both the main game and the mini-game will be deleted.",
  },
];

function SettingsScreen() {
  const navigate = useNavigate();
  const { profile, update } = useProfile();
  const [email, setEmail] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ResetId | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [diff, setDiff] = useState<DiffId>("normal");

  useEffect(() => {
    setDiff(loadDiff());
  }, []);

  const chooseDiff = (id: DiffId) => {
    setDiff(id);
    saveDiff(id);
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setEmail(session?.user?.email ?? null),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  const runReset = (id: ResetId) => {
    if (id === "mini" || id === "all") {
      resetMerge();
      resetCollection();
      resetChallenge();
    }
    if (id === "main" || id === "all") {
      const fresh = defaultProfile();
      saveProfile(fresh);
      update(() => fresh);
    }
    setConfirming(null);
    setDone(
      id === "mini"
        ? "Mini-game progress wiped."
        : id === "main"
          ? "Main game progress wiped."
          : "All progress wiped.",
    );
  };

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto min-h-[100dvh] max-w-md px-4 pb-10 pt-5">
        <header className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Settings</h1>
          <Link to="/menu" className="hr-btn px-3 py-1 text-xs">
            Back
          </Link>
        </header>

        {NATIVE ? (
          <section className="hr-panel mt-4 p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary">Progress</h2>
            <p className="mt-2 text-xs text-muted-foreground">
              Your progress is saved on this device. No account needed.
            </p>
          </section>
        ) : (
        <section className="hr-panel mt-4 p-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-primary">Account</h2>
          <p className="mt-2 font-mono text-[11px] text-muted-foreground">
            {email ? `Signed in as ${email}` : "Playing as guest — progress stays on this device."}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            To play under a different email address, sign out and sign back in with that Google
            account.
          </p>
          <div className="mt-3">
            {email ? (
              <button
                className="hr-btn w-full justify-center text-sm"
                onClick={async () => {
                  await supabase.auth.signOut();
                  navigate({ to: "/", replace: true });
                }}
              >
                Sign out / change email
              </button>
            ) : (
              <Link to="/" className="hr-btn w-full justify-center text-sm">
                Sign in with Google
              </Link>
            )}
          </div>
        </section>
        )}

        <section className="hr-panel mt-4 p-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-primary">Difficulty</h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Sets how aggressive monsters are in every mode — their speed, damage and fire rate.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DIFFS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => chooseDiff(d.id)}
                className={`hr-panel p-2 text-center text-sm font-bold active:scale-[0.98] ${
                  diff === d.id ? "text-primary ring-2 ring-primary" : "text-muted-foreground"
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {DIFFS.find((d) => d.id === diff)?.desc}
          </p>
        </section>

        <section className="hr-panel mt-4 p-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-primary">View &amp; aiming</h2>
          <div className="mt-3">
            <PlayOptions />
          </div>
        </section>

        <section className="hr-panel mt-4 p-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-destructive">
            Danger zone
          </h2>
          {profile && (
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              Current: Lv. {profile.heroLevel} · {profile.coins.toLocaleString()}g · level{" "}
              {profile.unlockedLevel} unlocked
            </p>
          )}

          {done ? (
            <p className="mt-3 text-center font-mono text-[11px] text-chart-2">
              {done} Fresh start ready.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {RESETS.map((r) => (
                <div key={r.id} className="rounded-lg border border-border/60 bg-background/30 p-3">
                  <p className="text-xs font-bold text-foreground">{r.label}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{r.what}</p>
                  <p className="mt-1 text-[11px] text-chart-2">{r.keeps}</p>
                  {confirming === r.id ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-center text-[11px] font-bold text-destructive">
                        This cannot be undone. {r.warn}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          className="hr-btn justify-center text-sm"
                          onClick={() => setConfirming(null)}
                        >
                          Cancel
                        </button>
                        <button
                          className="hr-btn hr-btn-danger justify-center text-sm"
                          onClick={() => runReset(r.id)}
                        >
                          Yes, delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className="hr-btn hr-btn-danger mt-2 w-full justify-center text-xs"
                      onClick={() => setConfirming(r.id)}
                    >
                      {r.label}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
