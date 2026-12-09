import { useCallback, useEffect, useRef, useState } from "react";
import { spriteUrl } from "@/game/sprites";
import { familyById, tierArt, tierName } from "@/game/merge";
import {
  CH_COLS,
  TG_COLS,
  bagLabel,
  challengeComplete,
  energyName,
  energyValue,
  freeChallengeCell,
  levelFamilies,
  LINES,
  LINE_COUNT,
  addToBag,
  lineComplete,
  lineReward,
  levelReward,
  linesCleared,
  loadChallenge,
  newChallenge,
  placeFromBag,
  saveChallenge,
  settleCrates,
  type ChCell,
  type ChallengeState,
} from "@/game/energyChallenge";


import eBox1 from "@/assets/energy-box-1.png";
import eBox2 from "@/assets/energy-box-2.png";
import eBox3 from "@/assets/energy-box-3.png";
import eBox4 from "@/assets/energy-box-4.png";
import eCrate from "@/assets/energy-crate.png";

const ENERGY_ART = [eBox1, eBox2, eBox3, eBox4];
const energyArt = (tier: number) => ENERGY_ART[Math.min(tier, ENERGY_ART.length - 1)]!;

interface Props {
  energy: number;
  /** spend one energy; returns false when the player is empty */
  spendEnergy: () => boolean;
  /** energy handed back by an energy box (may push over the cap) */
  addEnergy: (amount: number) => void;
  /** a merge happened on the challenge board */
  onMerge: (tier: number) => void;
  /** a target was handed in */
  onTarget: (tier: number) => void;
  /** the whole level was cleared */
  onLevel: (level: number) => void;
  flash: (msg: string) => void;
}

function cellArt(cell: ChCell) {
  if (!cell) return null;
  if (cell.kind === "item") return { src: spriteUrl(tierArt(cell.fam, cell.tier)), alt: tierName(cell.fam, cell.tier) };
  if (cell.kind === "energy") return { src: energyArt(cell.tier), alt: energyName(cell.tier) };
  return { src: eCrate, alt: "Energy Generator" };
}

function ChCellView({
  cell,
  selected,
  onTap,
}: {
  cell: ChCell;
  selected: boolean;
  onTap: () => void;
}) {
  const art = cellArt(cell);
  const empty = cell?.kind === "ecrate" && cell.taps <= 0;
  return (
    <button
      type="button"
      onClick={onTap}
      className={`relative flex aspect-square items-center justify-center rounded-lg border transition-colors ${
        selected
          ? "border-primary bg-primary/30"
          : "border-border/50 bg-background/50 active:bg-primary/15"
      }`}
    >
      {art && (
        <img
          src={art.src}
          alt={art.alt}
          className={`size-[82%] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] ${
            empty ? "opacity-40 grayscale" : ""
          }`}
          draggable={false}
        />
      )}
      {cell?.kind === "energy" && (
        <span className="pointer-events-none absolute bottom-0 right-0.5 font-mono text-[9px] font-black text-amber-300">
          {energyValue(cell.tier)}
        </span>
      )}
    </button>
  );
}

export function EnergyChallenge({
  energy,
  spendEnergy,
  addEnergy,
  onMerge,
  onTarget,
  onLevel,
  flash,
}: Props) {
  const [st, setSt] = useState<ChallengeState | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    setSt(loadChallenge());
  }, []);

  useEffect(() => {
    if (st) saveChallenge(st);
  }, [st]);

  // keep energy generators topped up on their own 15 minute cycle
  useEffect(() => {
    const id = window.setInterval(() => {
      setSt((s) => {
        if (!s) return s;
        const board = settleCrates(s.board);
        return board === s.board ? s : { ...s, board };
      });
    }, 10_000);
    const reload = () => setSt(loadChallenge());
    window.addEventListener("hr-challenge-updated", reload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("hr-challenge-updated", reload);
    };
  }, []);

  const produce = useCallback(() => {
    setSt((s) => {
      if (!s) return s;
      const slot = freeChallengeCell(s.board);
      if (slot < 0) {
        flash("Challenge board is full.");
        return s;
      }
      if (!spendEnergy()) {
        flash("Out of energy — it refills 1 every 2 minutes.");
        return s;
      }
      const board = s.board.slice();
      const fams = levelFamilies(s.level);
      const owned = s.board.filter((c) => c !== null && c.kind === "item").length;
      board[slot] = { kind: "item", fam: fams[owned % fams.length]!.id, tier: 0 };
      return { ...s, board };
    });
  }, [spendEnergy, flash]);

  const place = useCallback(
    (i: number) => {
      setSt((s) => {
        if (!s) return s;
        const next = placeFromBag(s, i);
        if (next === s) flash("Challenge board is full.");
        return next;
      });
    },
    [flash],
  );


  const tap = useCallback(
    (i: number) => {
      setSt((s) => {
        if (!s) return s;
        const cell = s.board[i] ?? null;

        // energy generator: tap to drop an energy box
        if (cell && cell.kind === "ecrate") {
          setSel(null);
          if (cell.taps <= 0) {
            const cleared = s.board.slice();
            cleared[i] = null;
            flash("Generator used up.");
            return { ...s, board: cleared };
          }
          const slot = freeChallengeCell(s.board);
          if (slot < 0) {
            flash("Challenge board is full.");
            return s;
          }
          const board = s.board.slice();
          const left = cell.taps - 1;
          board[i] = left > 0 ? { ...cell, taps: left } : null;
          if (left <= 0) flash("Generator used up.");
          board[slot] = { kind: "energy", tier: 0 };
          return { ...s, board };
        }

        if (sel === null) {
          if (cell) setSel(i);
          return s;
        }
        if (sel === i) {
          // tapping a selected energy box collects it
          if (cell && cell.kind === "energy") {
            const board = s.board.slice();
            board[i] = null;
            const gain = energyValue(cell.tier);
            setSel(null);
            window.setTimeout(() => addEnergy(gain), 0);
            flash(`+${gain} ⚡ from ${energyName(cell.tier)}`);
            return { ...s, board };
          }
          setSel(null);
          return s;
        }

        const src = s.board[sel] ?? null;
        const board = s.board.slice();

        if (
          src &&
          cell &&
          src.kind === "item" &&
          cell.kind === "item" &&
          cell.fam === src.fam &&
          cell.tier === src.tier &&
          src.tier < familyById(src.fam).tiers.length - 1
        ) {
          const tier = src.tier + 1;
          board[i] = { kind: "item", fam: src.fam, tier };
          board[sel] = null;
          setSel(null);
          window.setTimeout(() => onMerge(tier), 0);
          return { ...s, board };
        }

        if (
          src &&
          cell &&
          src.kind === "energy" &&
          cell.kind === "energy" &&
          src.tier === cell.tier &&
          src.tier < ENERGY_ART.length - 1
        ) {
          board[i] = { kind: "energy", tier: src.tier + 1 };
          board[sel] = null;
          setSel(null);
          return { ...s, board };
        }

        board[i] = src;
        board[sel] = cell;
        setSel(null);
        return { ...s, board };
      });
    },
    [sel, onMerge, addEnergy, flash],
  );

  /** hand a matching board item over to one target slot */
  const submit = useCallback(
    (ti: number) => {
      setSt((s) => {
        if (!s) return s;
        const t = s.targets[ti];
        if (!t || s.done[ti]) return s;
        const idx = s.board.findIndex(
          (c) => c !== null && c.kind === "item" && c.fam === t.fam && c.tier === t.tier,
        );
        if (idx < 0) {
          flash(`Merge a ${tierName(t.fam, t.tier)} first.`);
          return s;
        }
        const board = s.board.slice();
        board[idx] = null;
        const done = s.done.slice();
        done[ti] = true;
        let next: ChallengeState = { ...s, board, done };
        window.setTimeout(() => onTarget(t.tier), 0);

        // every line through this slot — row, column and diagonals
        LINES.forEach((slots, li) => {
          if (!slots.includes(ti)) return;
          if (lineComplete(s.done, li) || !lineComplete(done, li)) return;
          const rw = lineReward(li);
          next = addToBag(next, rw.items);
          window.setTimeout(() => addEnergy(rw.energy), 0);
          flash(rw.label);
        });
        next.rows = linesCleared(next);

        if (challengeComplete(next)) {
          const level = next.level;
          const lv = levelReward(level);
          next = addToBag(next, lv.items);
          window.setTimeout(() => {
            onLevel(level);
            addEnergy(lv.energy);
          }, 0);
          flash(lv.label);
          const fresh = newChallenge(level + 1);
          return { ...fresh, board: next.board, bag: next.bag, cleared: next.cleared + 1 };
        }
        return next;
      });
    },
    [flash, onTarget, onLevel, addEnergy],
  );

  if (!st) return <div className="mt-3 h-40" />;
  const fams = levelFamilies(st.level);
  const cleared = linesCleared(st);

  return (
    <div className="mt-3 space-y-3">
      <section className="hr-panel p-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xs font-black uppercase tracking-widest text-primary">
            Energy Merge Challenge
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            Level {st.level} · {st.cleared} cleared
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Merge {fams.map((f) => f.name).join(" + ")} pieces below, then submit them into the grid
          above. Each row, column or diagonal cleared pays +3 ⚡ and fills the charge meter — clear
          the whole map to earn Energy Boxes and Generators into your stash. Tap a generator for
          Energy Boxes — merge them up (3 → 8 → 20 → 50) and tap a box twice to drink it.
        </p>

      </section>

      {/* target grid */}
      <section className="rounded-2xl border-2 border-amber-400/40 bg-gradient-to-b from-amber-500/10 via-card/70 to-background p-2">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${TG_COLS}, minmax(0, 1fr))` }}
        >
          {st.targets.map((t, i) => {
            const filled = st.done[i];
            const ready = st.board.some(
              (c) => c !== null && c.kind === "item" && c.fam === t.fam && c.tier === t.tier,
            );
            return (
              <button
                key={i}
                type="button"
                disabled={filled || !ready}
                onClick={() => submit(i)}
                className={`relative flex aspect-square items-center justify-center rounded-lg border ${
                  filled
                    ? "border-emerald-400/70 bg-emerald-500/20"
                    : ready
                      ? "border-emerald-400 bg-emerald-500/10 shadow-[0_0_10px_rgba(52,211,153,0.5)]"
                      : "border-border/50 bg-background/40"
                }`}
              >
                <img
                  src={spriteUrl(tierArt(t.fam, t.tier))}
                  alt={tierName(t.fam, t.tier)}
                  className={`size-[78%] object-contain ${filled ? "opacity-35" : ""}`}
                  draggable={false}
                />
                {filled && (
                  <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-emerald-300">
                    ✓
                  </span>
                )}
                {!filled && ready && (
                  <span className="absolute bottom-0 left-0 right-0 rounded-b-lg bg-emerald-500/85 py-[1px] text-[8px] font-black uppercase text-background">
                    Submit
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-[9px] font-black uppercase tracking-widest text-amber-300">
            Charge
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-background/60">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-primary transition-all"
              style={{ width: `${(cleared / LINE_COUNT) * 100}%` }}
            />
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">
            {cleared}/{LINE_COUNT} lines
          </span>
        </div>
        <p className="mt-1 text-center text-[9px] text-muted-foreground">
          Full map clear pays {levelReward(st.level).label.replace("Map cleared! ", "")}
        </p>
      </section>

      {/* energy stash — swipe left / right through unplaced rewards */}
      <section className="hr-panel p-2">
        <div className="flex items-baseline justify-between px-1">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-amber-300">
            Energy Stash
          </h3>
          <span className="font-mono text-[10px] text-muted-foreground">{st.bag.length} held</span>
        </div>
        {st.bag.length === 0 ? (
          <p className="px-1 pb-1 pt-1 text-[10px] text-muted-foreground">
            Empty — clear lines in the grid above to earn Energy Generators and Boxes.
          </p>
        ) : (
          <div className="mt-1 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {st.bag.map((it, i) => (
              <button
                key={i}
                type="button"
                onClick={() => place(i)}
                className="flex w-20 shrink-0 snap-start flex-col items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/10 p-1.5 active:bg-amber-500/25"
              >
                <img
                  src={it.kind === "ecrate" ? eCrate : energyArt(it.tier)}
                  alt={bagLabel(it)}
                  className="size-10 object-contain"
                  draggable={false}
                />
                <span className="line-clamp-2 text-center text-[8px] font-bold leading-tight text-foreground">
                  {bagLabel(it)}
                </span>
                <span className="text-[8px] font-black uppercase text-amber-300">Place</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* merge board */}
      <section
        className="grid gap-1.5 rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card/70 to-background p-2"
        style={{ gridTemplateColumns: `repeat(${CH_COLS}, minmax(0, 1fr))` }}
      >
        {st.board.map((c, i) => (
          <ChCellView key={i} cell={c} selected={sel === i} onTap={() => tap(i)} />
        ))}
      </section>


      <button
        type="button"
        onClick={produce}
        disabled={energy <= 0}
        className="w-full rounded-xl border border-primary/60 bg-primary/25 py-2 text-xs font-black text-foreground disabled:opacity-40"
      >
        Draw piece · 1 ⚡ ({energy} left)
      </button>
      <p className="text-center text-[10px] text-muted-foreground">
        Energy Generators and Boxes come only from fully clearing a challenge map.
      </p>
    </div>
  );
}
