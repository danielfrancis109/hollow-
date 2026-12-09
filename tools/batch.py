"""Run the whole roster through Meshy with at most N jobs in flight."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import meshy
HUMANOID = set("brute archer warden knight sniper hexer golem revenant colossus juggernaut destroyer behemoth overlord bonechoir ashenhierarch vaultbreaker ossuary emberchampion rimetyrant spinesovereign warlock voidling bulwark glacierking dreadreaper magmaexecutioner".split())
N = 10
roster = json.load(open(os.path.join(meshy.OUT, "roster.json")))
for it in range(400):
    jobs = meshy.load()
    active = [k for k, v in jobs.items() if v["stage"] in ("model", "rig")]
    todo = [k for k in roster if k not in jobs]
    for k in todo[: max(0, N - len(active))]:
        meshy.create(k, roster[k], k in HUMANOID)
    meshy.poll()
    jobs = meshy.load()
    left = [k for k in roster if k not in jobs or jobs[k]["stage"] in ("model", "rig")]
    print("round", it, "remaining", len(left), flush=True)
    if not left:
        break
    time.sleep(25)
print({k: v["stage"] for k, v in meshy.load().items()})
