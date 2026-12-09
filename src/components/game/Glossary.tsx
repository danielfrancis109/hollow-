import {
  ATTACK_FORMS,
  ENEMIES,
  MEGA_BOSSES,
  SHOP_UPGRADES,
  WEAPONS,
  type UpgradeId,
} from "@/game/config";
import { spriteUrl } from "@/game/sprites";
import type { Profile } from "@/game/storage";

/** Bosses that are not raid-tier mega bosses. */
const isBoss = (id: string) => !!ENEMIES[id]?.boss && !ENEMIES[id]?.mega;
const isMega = (id: string) => MEGA_BOSSES.includes(id) || !!ENEMIES[id]?.mega;

function Entry({
  id,
  name,
  color,
  desc,
  stats,
  art,
}: {
  id: string;
  name: string;
  color?: string;
  desc?: string;
  stats?: string;
  art?: string;
}) {
  return (
    <li key={id} className="flex items-center gap-3 hr-panel px-3 py-2 text-xs">
      {art && (
        <img
          src={art}
          alt={name}
          loading="lazy"
          className="size-12 shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
        />
      )}
      <span className="flex-1">
        <span className="block font-semibold" style={{ color }}>
          {name}
        </span>
        {desc && <span className="block text-[11px] text-muted-foreground">{desc}</span>}
        {stats && (
          <span className="block font-mono text-[10px] text-muted-foreground">{stats}</span>
        )}
      </span>
    </li>
  );
}

function Section({
  title,
  hint,
  children,
  empty,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
  empty: boolean;
}) {
  return (
    <>
      <h2 className="mt-5 text-xs font-bold uppercase tracking-widest text-primary">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      {empty ? (
        <p className="mt-2 text-[11px] text-muted-foreground">Nothing recorded yet.</p>
      ) : (
        <ul className="mt-2 space-y-1">{children}</ul>
      )}
    </>
  );
}

/**
 * Glossary of everything the hero has actually met. Monsters, bosses and mega
 * bosses only appear once they have been encountered in a run.
 */
export function Glossary({ profile }: { profile: Profile }) {
  const met = new Set(profile.discovered ?? []);
  const seenIds = [...met].filter((id) => ENEMIES[id]);
  const minions = seenIds.filter((id) => !isBoss(id) && !isMega(id));
  const bosses = seenIds.filter(isBoss);
  const megas = seenIds.filter(isMega);
  const weapons = WEAPONS.filter((w) => profile.weapons[w.id]?.unlocked);
  const upgrades = SHOP_UPGRADES.filter((u) => (profile.upgrades[u.id as UpgradeId] ?? 0) > 0);

  return (
    <div>
      <p className="text-xs text-muted-foreground">
        Entries are written down the first time you meet them in a run — {met.size} recorded so far.
      </p>

      <Section
        title={`Monsters (${minions.length})`}
        hint="Every minion archetype you have fought."
        empty={minions.length === 0}
      >
        {minions.map((id) => {
          const d = ENEMIES[id];
          return (
            <Entry
              key={id}
              id={id}
              name={d.name}
              color={d.color}
              art={spriteUrl(id)}
              stats={`${d.hp} hp · ${d.damage} dmg · ${d.ranged ? "ranged" : "melee"}`}
            />
          );
        })}
      </Section>

      <Section
        title={`Bosses (${bosses.length})`}
        hint="Named bosses alternate through a rotation of signature attacks."
        empty={bosses.length === 0}
      >
        {bosses.map((id) => {
          const d = ENEMIES[id];
          return (
            <Entry
              key={id}
              id={id}
              name={d.name}
              color={d.color}
              art={spriteUrl(id)}
              desc={d.title}
              stats={`${d.hp} hp · ${d.damage} dmg`}
            />
          );
        })}
      </Section>

      <Section
        title={`Mega bosses (${megas.length})`}
        hint="Raid-tier horrors. Three aegis fragments scatter whenever one lands."
        empty={megas.length === 0}
      >
        {megas.map((id) => {
          const d = ENEMIES[id];
          return (
            <Entry
              key={id}
              id={id}
              name={d.name}
              color={d.color}
              art={spriteUrl(id)}
              desc={d.title}
              stats={`${d.hp} hp · ${d.damage} dmg`}
            />
          );
        })}
      </Section>

      <Section
        title={`Weapons (${weapons.length})`}
        hint="Weapons you own, with their form ladder."
        empty={weapons.length === 0}
      >
        {weapons.map((w) => (
          <Entry
            key={w.id}
            id={w.id}
            name={w.name}
            desc={w.desc}
            stats={`Lv. ${profile.weapons[w.id]?.level ?? 1} · ${w.forms.join(" → ")}`}
          />
        ))}
      </Section>

      <Section
        title={`Upgrades (${upgrades.length})`}
        hint="Permanent shop upgrades you have ranked up."
        empty={upgrades.length === 0}
      >
        {upgrades.map((u) => (
          <Entry
            key={u.id}
            id={u.id}
            name={`${u.name} · rank ${profile.upgrades[u.id as UpgradeId] ?? 0}/${u.max}`}
            desc={u.desc}
          />
        ))}
      </Section>

      <Section
        title="Attack forms"
        hint="Extra attacks scavenged during survival runs."
        empty={false}
      >
        {ATTACK_FORMS.map((f) => (
          <Entry key={f.id} id={f.id} name={f.name} desc={f.desc} />
        ))}
      </Section>
    </div>
  );
}
