import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { NATIVE } from "@/lib/native";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import keyart from "@/assets/keyart-portrait.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Hollow Run — Chibi Action RPG" },
      {
        name: "description",
        content:
          "Hollow Run: a touch-first chibi action RPG. Sign in with Google to keep your profile, campaign stars and high scores, then dive into campaign, survival or savage mode.",
      },
      { property: "og:title", content: "Hollow Run — Chibi Action RPG" },
      {
        property: "og:description",
        content:
          "Sign in, level your weapons and fight through campaign, survival and savage mode.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // the app has no sign-in: progress lives on the device; home is the "Enter the Hollow" title screen
  component: NATIVE ? NativeHome : IntroScreen,
});

// The iOS app has no sign-in (progress lives on the device), so it shows the
// original title art with the "Enter the Hollow" button, which opens the menu.
function NativeHome() {
  const navigate = useNavigate();
  const { profile } = useProfile();
  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-background">
      <img
        src={keyart.url}
        alt="Chibi white-haired warrior resting on castle steps with his sword and a small demon companion"
        width={1024}
        height={1536}
        className="absolute inset-0 h-full w-full object-cover object-top"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/25 to-background" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col justify-end px-6 pb-10">
        <h1 className="sr-only">Hollow Run</h1>
        <p className="text-center text-sm text-muted-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          A stranded time-traveller hunting the shards of his wrecked ship.
        </p>

        <div className="mt-7 space-y-2">
          <button
            className="hr-btn hr-btn-primary w-full justify-center text-lg"
            onClick={() => navigate({ to: "/menu" })}
          >
            Enter the Hollow
          </button>
          <p className="text-center text-[11px] text-muted-foreground">
            Your progress is saved on this device.
          </p>
          {profile && (
            <p className="pt-1 text-center font-mono text-[11px] text-muted-foreground">
              Hero Lv. {profile.heroLevel} · {profile.coins}g · best savage wave{" "}
              {profile.bestSavageWave ?? 0}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

function IntroScreen() {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setEmail(session?.user?.email ?? null),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setError("Sign-in failed. Please try again.");
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    setBusy(false);
  };

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-background">
      <img
        src={keyart.url}
        alt="Chibi white-haired warrior resting on castle steps with his sword and a small demon companion"
        width={1024}
        height={1536}
        className="absolute inset-0 h-full w-full object-cover object-top"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/25 to-background" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col justify-end px-6 pb-10">
        <h1 className="sr-only">Hollow Run</h1>
        <p className="text-center text-sm text-muted-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          A stranded time-traveller hunting the shards of his wrecked ship.
        </p>

        <div className="mt-7 space-y-2">
          {email ? (
            <>
              <p className="text-center font-mono text-[11px] text-chart-2">
                Signed in as {email} — progress and high scores are saved.
              </p>
              <button
                className="hr-btn hr-btn-primary w-full justify-center text-lg"
                onClick={() => navigate({ to: "/menu" })}
              >
                Enter the Hollow
              </button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={async () => {
                  await supabase.auth.signOut();
                  setEmail(null);
                }}
              >
                Sign out
              </Button>
            </>
          ) : (
            <>
              <button
                className="hr-btn hr-btn-primary w-full justify-center text-lg"
                disabled={busy}
                onClick={signIn}
              >
                {busy ? "Opening Google…" : "Sign in with Google"}
              </button>
              {error && (
                <p className="text-center text-xs text-destructive" role="alert">
                  {error}
                </p>
              )}
              <Link to="/menu" className="hr-btn w-full justify-center text-lg">
                Play as guest
              </Link>
            </>
          )}
          {profile && (
            <p className="pt-1 text-center font-mono text-[11px] text-muted-foreground">
              Hero Lv. {profile.heroLevel} · {profile.coins}g · best savage wave{" "}
              {profile.bestSavageWave ?? 0}
            </p>
          )}
        </div>

        <a
          href="https://apps.apple.com/us/app/hollow-run/id6808845340"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
           Get Hollow Run on the App Store
        </a>
      </div>
    </main>
  );
}
