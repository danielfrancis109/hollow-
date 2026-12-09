"""Convert .glb files to self-contained .gltf JSON (buffer embedded as a data URI), saved as .json."""
import base64, json, struct, sys, os
for path in sys.argv[1:]:
    b = open(path, "rb").read()
    magic, ver, total = struct.unpack_from("<III", b, 0)
    assert magic == 0x46546C67, path
    off, doc, bin_ = 12, None, b""
    while off < total:
        ln, typ = struct.unpack_from("<II", b, off); off += 8
        chunk = b[off:off + ln]; off += ln
        if typ == 0x4E4F534A: doc = json.loads(chunk)
        elif typ == 0x004E4942: bin_ = chunk
    for buf in doc.get("buffers", []):
        if "uri" not in buf and not buf.get("extensions", {}).get("EXT_meshopt_compression", {}).get("fallback"):
            buf["uri"] = "data:application/octet-stream;base64," + base64.b64encode(bin_[:buf["byteLength"]]).decode()
            break
    out = path[:-4] + ".json"
    json.dump(doc, open(out, "w"), separators=(",", ":"))
    os.remove(path)
