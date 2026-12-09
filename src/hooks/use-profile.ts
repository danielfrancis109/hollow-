import { useCallback, useEffect, useRef, useState } from "react";
import { loadProfile, onProfileSlotChange, saveProfile, type Profile } from "@/game/storage";

/** Reads the saved profile after hydration and persists every update. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!loaded.current) {
      loaded.current = true;
      setProfile(loadProfile());
    }
    // signing in or out swaps the save slot: re-read from the new one
    return onProfileSlotChange(() => setProfile(loadProfile()));
  }, []);

  const update = useCallback((fn: (p: Profile) => Profile) => {
    setProfile((prev) => {
      const base = prev ?? loadProfile();
      const next = fn(base);
      saveProfile(next);
      return next;
    });
  }, []);

  return { profile, update };
}
