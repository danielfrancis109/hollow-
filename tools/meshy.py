"""Meshy pipeline: image -> textured 3D model (+ optional rig & animations).
Usage: python3 meshy.py create NAME IMAGE [humanoid]   -> prints task id, stores in jobs.json
       python3 meshy.py poll                            -> polls all jobs, downloads finished GLBs
The API key is injected by the network proxy; we send a placeholder header."""
import base64, json, os, subprocess, sys, time

API = "https://api.meshy.ai/openapi/v1"
OUT = os.path.join(os.path.dirname(__file__), "..", "meshy")
JOBS = os.path.join(OUT, "jobs.json")

def call(method, path, body=None):
    cmd = ["curl", "-s", "-m", "120", "-X", method, "-H", "Authorization: Bearer proxy-injected", "-H", "Content-Type: application/json", API + path]
    if body is not None:
        tmp = os.path.join(OUT, ".body.json")
        with open(tmp, "w") as f:
            json.dump(body, f)
        cmd[cmd.index(API + path):cmd.index(API + path)] = ["--data-binary", "@" + tmp]
    r = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return json.loads(r.stdout)
    except Exception:
        return {"raw": r.stdout[:500], "err": r.stderr[:300]}

def load():
    return json.load(open(JOBS)) if os.path.exists(JOBS) else {}

def save(j):
    json.dump(j, open(JOBS, "w"), indent=1)

def create(name, image, humanoid=False, extra=None):
    data = base64.b64encode(open(image, "rb").read()).decode()
    body = {
        "image_url": "data:image/png;base64," + data,
        "should_texture": True,
        "enable_pbr": False,
        "should_remesh": True,
        "topology": "triangle",
        "target_polycount": 12000,
    }
    if humanoid:
        body["pose_mode"] = "a-pose"
    if extra:
        body.update(extra)
    res = call("POST", "/image-to-3d", body)
    print(name, str(res)[:200])
    if "result" in res:
        j = load()
        j[name] = {"task": res["result"], "humanoid": humanoid, "stage": "model"}
        save(j)

def download(url, path):
    r = subprocess.run(["curl", "-s", "-m", "300", "-L", "-o", path, "-w", "%{http_code}", url], capture_output=True, text=True)
    return r.stdout

def poll():
    j = load()
    for name, job in j.items():
        if job.get("stage") == "done":
            continue
        if job["stage"] == "model":
            t = call("GET", "/image-to-3d/" + job["task"])
            st = t.get("status")
            print(name, "model", st, t.get("progress"), (t.get("task_error") or {}).get("message", ""))
            if st == "SUCCEEDED":
                job["model_urls"] = t.get("model_urls")
                code = download(t["model_urls"]["glb"], os.path.join(OUT, name + ".glb"))
                print("  download", code, t["model_urls"]["glb"][:60])
                if code == "200":
                    job["stage"] = "rig" if job["humanoid"] else "done"
            elif st in ("FAILED", "CANCELED", "EXPIRED"):
                job["stage"] = "failed"
                job["error"] = t
        if job["stage"] == "rig" and "rig_task" not in job:
            res = call("POST", "/rigging", {"input_task_id": job["task"], "height_meters": 1.7})
            print(name, "rig create", res)
            if "result" in res:
                job["rig_task"] = res["result"]
        elif job["stage"] == "rig":
            t = call("GET", "/rigging/" + job["rig_task"])
            st = t.get("status")
            print(name, "rig", st, t.get("progress"), (t.get("task_error") or {}).get("message", ""))
            if st == "SUCCEEDED":
                job["rig_result"] = t.get("result")
                res = t.get("result") or {}
                for k, v in res.items():
                    if isinstance(v, str) and v.startswith("http") and v.split("?")[0].endswith(".glb"):
                        print("  dl", k, download(v, os.path.join(OUT, f"{name}.{k}.glb")))
                    elif isinstance(v, dict):
                        for k2, v2 in v.items():
                            if isinstance(v2, str) and v2.split("?")[0].endswith(".glb"):
                                print("  dl", k2, download(v2, os.path.join(OUT, f"{name}.{k2}.glb")))
                job["stage"] = "done"
            elif st in ("FAILED", "CANCELED", "EXPIRED"):
                job["stage"] = "rigfailed"
                job["error"] = t
    save(j)

if __name__ == "__main__":
    if sys.argv[1] == "create":
        create(sys.argv[2], sys.argv[3], len(sys.argv) > 4 and sys.argv[4] == "humanoid")
    else:
        poll()
