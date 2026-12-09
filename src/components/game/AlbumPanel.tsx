import {
  ALBUM,
  albumTotals,
  chestNeed,
  chestReward,
  pageComplete,
  pageSlots,
  piecesOn,
  type AlbumPage,
  type CollectionState,
} from "@/game/collection";
import { rewardText } from "@/game/merge";
import { Gauge } from "@/components/game/ui";

/** One album page rendered as a sliced puzzle that fills in as pieces land. */
function PagePuzzle({ page, have }: { page: AlbumPage; have: number }) {
  const slots = pageSlots(page);
  return (
    <div
      className="grid gap-[2px] overflow-hidden rounded-lg border border-border/60 bg-background/70"
      style={{ gridTemplateColumns: `repeat(${page.cols}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: slots }, (_, i) => {
        const col = i % page.cols;
        const row = Math.floor(i / page.cols);
        const filled = i < have;
        return (
          <div
            key={i}
            className={`aspect-square ${filled ? "" : "bg-foreground/5"}`}
            style={
              filled
                ? {
                    backgroundImage: `url(${page.art})`,
                    backgroundSize: `${page.cols * 100}% ${page.rows * 100}%`,
                    backgroundPosition: `${page.cols > 1 ? (col / (page.cols - 1)) * 100 : 0}% ${
                      page.rows > 1 ? (row / (page.rows - 1)) * 100 : 0
                    }%`,
                  }
                : undefined
            }
          />
        );
      })}
    </div>
  );
}

/**
 * The Collection Meter: current essence toward the next chest, the milestone
 * ladder ahead, a preview of what each chest pays, and the claim button.
 */
export function CollectionMeter({
  col,
  onClaimChest,
  compact = false,
}: {
  col: CollectionState;
  onClaimChest: () => void;
  compact?: boolean;
}) {
  const idx = col.chestsClaimed + col.pending;
  const need = chestNeed(idx);
  const ladder = [0, 1, 2, 3].map((n) => idx + n);

  return (
    <section className="hr-panel p-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-black uppercase tracking-widest text-primary">
          Collection Meter
        </h2>
        <span className="font-mono text-[11px] text-muted-foreground">
          {col.totalEssence} essence earned
        </span>
      </div>
      {!compact && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Merge Essence is earned by every merge on either board, plus bonuses from Requests and
          challenge targets. It is never spent — it only fills this meter.
        </p>
      )}
      <Gauge
        value={col.essence}
        max={need}
        variant="xp"
        height="h-3"
        className="mt-2"
        label={`${col.essence} / ${need} essence`}
      />

      <div className="mt-2 rounded-xl border border-primary/40 bg-primary/10 p-2">
        <p className="text-[10px] font-black uppercase tracking-wide text-primary">
          Next: Collection Chest #{idx + 1}
        </p>
        <p className="text-[11px] text-foreground">{rewardText(chestReward(idx))}</p>
        <p className="font-mono text-[10px] text-muted-foreground">
          {Math.max(0, need - col.essence)} essence to go
        </p>
      </div>

      <button
        type="button"
        disabled={col.pending <= 0}
        onClick={onClaimChest}
        className={`mt-2 w-full rounded-xl border px-3 py-2 text-xs font-black active:scale-[0.99] ${
          col.pending > 0
            ? "animate-pulse border-primary bg-primary/30 text-foreground"
            : "border-border/60 bg-card/60 text-muted-foreground opacity-60"
        }`}
      >
        {col.pending > 0 ? `CLAIM CHEST ×${col.pending}` : "NO CHEST READY YET"}
      </button>

      {!compact && (
        <p className="mt-2 font-mono text-[10px] text-muted-foreground">
          {col.chestsClaimed} claimed · each chest asks for more essence and pays out better.
        </p>
      )}

    </section>
  );
}

export function AlbumPanel({
  col,
  onClaimChest,
}: {
  col: CollectionState;
  onClaimChest: () => void;
}) {
  const totals = albumTotals(col);

  return (
    <div className="mt-3 space-y-4">
      <CollectionMeter col={col} onClaimChest={onClaimChest} />


      {/* ---------- album ---------- */}
      <section className="hr-panel p-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xs font-black uppercase tracking-widest text-primary">
            Album Restoration
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            {totals.have}/{totals.total} pieces
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Album Pieces drop from merges, Requests and challenge targets, and slot themselves into
          the page they belong to. Pages complete → artwork, lore and a reward.
        </p>
        <Gauge
          value={totals.have}
          max={totals.total}
          variant="weapon"
          height="h-2.5"
          className="mt-2"
          label={`${totals.pages}/${ALBUM.length} pages restored`}
        />
      </section>

      <div className="space-y-3">
        {ALBUM.map((p) => {
          const have = Math.min(pageSlots(p), piecesOn(col, p.id));
          const done = pageComplete(col, p);
          return (
            <section key={p.id} className="hr-panel p-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-black text-foreground">{p.title}</h3>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {have}/{pageSlots(p)}
                </span>
              </div>
              <div className="mt-2">
                {done ? (
                  <img
                    src={p.art}
                    alt={p.title}
                    className="w-full rounded-lg border border-primary/50 object-cover"
                  />
                ) : (
                  <PagePuzzle page={p} have={have} />
                )}
              </div>
              {done ? (
                <p className="mt-2 text-[11px] italic text-muted-foreground">{p.story}</p>
              ) : (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Reward on completion: {rewardText(p.reward)}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
