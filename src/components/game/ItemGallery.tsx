import { ATTACK_FORMS, BOONS, SHOP_UPGRADES, WEAPONS } from "@/game/config";
import { BUFFS, BUFF_IDS, RARE_BUFF_IDS } from "@/game/buffs";
import { PERKS } from "@/game/perks";
import { ABILITIES } from "@/game/abilities";
import { RELICS } from "@/game/relics";
import { VAULT_PERKS } from "@/game/vault";
import { spriteUrl, weaponIcon } from "@/game/sprites";

interface Item {
  key: string;
  name: string;
  desc: string;
  color?: string;
  icon?: string;
  art?: string;
  tag?: string;
}

function Card({ item }: { item: Item }) {
  return (
    <li className="hr-panel flex gap-2 p-2">
      <span
        className="grid size-11 shrink-0 place-items-center rounded-md bg-black/30 text-lg"
        style={{ color: item.color }}
      >
        {item.art ? (
          <img
            src={item.art}
            alt={item.name}
            loading="lazy"
            className="size-10 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
          />
        ) : (
          (item.icon ?? "◆")
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11px] font-bold" style={{ color: item.color }}>
          {item.name}
        </span>
        <span className="block text-[10px] leading-tight text-muted-foreground">{item.desc}</span>
        {item.tag && (
          <span className="mt-0.5 block font-mono text-[9px] text-chart-4">{item.tag}</span>
        )}
      </span>
    </li>
  );
}

function Group({ title, hint, items }: { title: string; hint: string; items: Item[] }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="text-xs font-bold uppercase tracking-widest text-primary">
        {title} ({items.length})
      </h3>
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
      <ul className="mt-2 grid grid-cols-2 gap-1.5">
        {items.map((i) => (
          <Card key={i.key} item={i} />
        ))}
      </ul>
    </section>
  );
}

/** Full illustrated catalogue of every item, buff, perk and weapon in the game. */
export function ItemGallery() {
  const buffs: Item[] = BUFF_IDS.map((id) => {
    const b = BUFFS[id];
    return {
      key: `buff-${id}`,
      name: b.name,
      desc: b.desc ?? "",
      color: b.color,
      icon: b.icon,
      art: spriteUrl(`potion-${id}`),
      tag: `${b.duration}s · dropped in runs`,
    };
  });

  const mythicRelics: Item[] = RARE_BUFF_IDS.map((id) => {
    const b = BUFFS[id];
    return {
      key: `relic-${id}`,
      name: b.name,
      desc: b.desc ?? "",
      color: b.color,
      icon: b.icon,
      art: spriteUrl(`potion-${id}`),
      tag: `${b.duration}s · rare relic`,
    };
  });

  const specials: Item[] = ABILITIES.filter((a) => !a.mythic).map((a) => ({
    key: `abil-${a.id}`,
    name: a.name,
    desc: a.desc,
    color: a.color,
    icon: a.icon,
    art: spriteUrl(a.art),
    tag: `${a.cooldown}s cooldown · level-up pick`,
  }));

  const mythicForms: Item[] = ABILITIES.filter((a) => a.mythic).map((a) => ({
    key: `abil-${a.id}`,
    name: a.name,
    desc: a.desc,
    color: a.color,
    icon: a.icon,
    art: spriteUrl(a.art),
    tag: `${a.killReq} kills to earn · ${a.cooldown}s cooldown`,
  }));

  const perks: Item[] = PERKS.map((p) => ({
    key: `perk-${p.id}`,
    name: p.name,
    desc: p.desc,
    color: p.color,
    icon: p.icon,
    tag: `stacks ×${p.max} · level-up pick`,
  }));

  const forms: Item[] = ATTACK_FORMS.map((f) => ({
    key: `form-${f.id}`,
    name: f.name,
    desc: f.desc,
    color: "#c08bff",
    icon: "✦",
    tag: "attack form · level-up pick",
  }));

  const relics: Item[] = RELICS.map((r) => ({
    key: `relic-${r.id}`,
    name: r.name,
    desc: r.desc,
    color: r.color,
    icon: r.icon,
    tag: `${r.price.toLocaleString()}g · armoury`,
  }));

  const vault: Item[] = Object.values(VAULT_PERKS).map((v) => ({
    key: `vault-${v.id}`,
    name: v.name,
    desc: v.desc,
    color: v.color,
    icon: v.icon,
    tag: "one use · campaign vault",
  }));

  const boons: Item[] = BOONS.map((b) => ({
    key: `boon-${b.id}`,
    name: b.name,
    desc: b.desc,
    color: b.color,
    icon: "🜂",
    tag: "chest perk · one level",
  }));

  const upgrades: Item[] = SHOP_UPGRADES.map((u) => ({
    key: `up-${u.id}`,
    name: u.name,
    desc: u.desc,
    color: "#f0c14b",
    icon: "▲",
    tag: `max rank ${u.max} · ${u.cost().toLocaleString()}g each`,
  }));

  const weapons: Item[] = WEAPONS.map((w) => ({
    key: `weapon-${w.id}`,
    name: w.name,
    desc: w.desc,
    color: "#ffd479",
    art: weaponIcon(w.id),
    tag: `${w.damage} dmg · ${w.price === 0 ? "owned" : `${w.price.toLocaleString()}g`}`,
  }));

  return (
    <div>
      <Group
        title="Power-ups"
        hint="Timed flasks that drop from monsters and breakables. Walk over one to drink it, or store it in the bag if you set items to store in Settings."
        items={buffs}
      />
      <Group
        title="Mythic relics"
        hint="Rare relics that surface roughly every one to three minutes during a run. Each one grants a short, run-defining magical power."
        items={mythicRelics}
      />
      <Group
        title="Special attacks"
        hint="Attack forms offered every third level. Each one can be upgraded twice into a transformed version."
        items={specials}
      />
      <Group
        title="Mythic attack forms"
        hint="A rarer set that has to be earned in the field — each only enters the choice pool once your kill count in the run clears its threshold."
        items={mythicForms}
      />
      <Group
        title="Level-up perks"
        hint="Offered when you level during a run. Every pick stacks and is lost when the run ends."
        items={perks}
      />
      <Group
        title="Attack forms"
        hint="Weapon-shaping picks offered alongside perks — they change how your shots behave."
        items={forms}
      />
      <Group
        title="Legendary relics"
        hint="Bought once in the armoury and equipped permanently for endless runs."
        items={relics}
      />
      <Group
        title="Vault relics"
        hint="Earned from campaign chests. Each is spent on a single campaign level."
        items={vault}
      />
      <Group
        title="Chest boons"
        hint="Rolled from sealed chests and equipped on the campaign screen for one level."
        items={boons}
      />
      <Group
        title="Permanent upgrades"
        hint="Gold-bought ranks in the armoury that apply to every mode, forever."
        items={upgrades}
      />
      <Group
        title="Weapons"
        hint="Your main attack. Each levels up mid-run and evolves into new forms."
        items={weapons}
      />
    </div>
  );
}
