# NEXCODE — servidor do "entender o código" para Python (usa o Jedi).
# Recebe pedidos em JSON, um por linha, e responde do mesmo jeito.
# argv: [pasta_da_biblioteca_jedi, pasta_do_projeto]
import json
import os
import sys

LIB, ROOT = sys.argv[1], sys.argv[2]
sys.path.insert(0, LIB)


def send(obj):
    sys.stdout.write(json.dumps(obj, default=str) + "\n")
    sys.stdout.flush()


try:
    import jedi
except Exception:  # Jedi ainda não instalado
    send({"ready": False, "error": "nojedi"})
    sys.exit(3)

project = jedi.Project(ROOT)
send({"ready": True, "jedi": jedi.__version__, "python": sys.version.split()[0]})


def where(n):
    return {
        "path": str(n.module_path) if n.module_path else None,
        "line": n.line,
        "column": n.column,
        "name": n.name,
        "builtin": bool(n.in_builtin_module()),
    }


def handle(req):
    op = req["op"]
    script = jedi.Script(code=req.get("source"), path=req.get("path"), project=project)
    line, col = req.get("line"), req.get("column")
    if op == "complete":
        out = []
        for c in script.complete(line, col)[:250]:
            out.append({"name": c.name, "type": c.type, "module": c.module_name, "description": c.description})
        return out
    if op == "goto":
        names = script.goto(line, col, follow_imports=True) or script.infer(line, col)
        return [where(n) for n in names if n.line is not None]
    if op == "refs":
        return [where(n) for n in script.get_references(line, col, include_builtins=False) if n.line is not None]
    if op == "rename":
        ref = script.rename(line, col, new_name=req["newName"])
        return {str(p): f.get_new_code() for p, f in ref.get_changed_files().items()}
    if op == "hover":
        names = script.infer(line, col) or script.help(line, col)
        if not names:
            return None
        n = names[0]
        sig = ""
        try:
            sigs = n.get_signatures()
            if sigs:
                sig = sigs[0].to_string()
        except Exception:
            pass
        doc = ""
        try:
            doc = n.docstring(raw=True)[:1500]
        except Exception:
            pass
        return {"name": n.name, "type": n.type, "full": n.full_name, "signature": sig, "doc": doc}
    raise ValueError("operação desconhecida: " + op)


for raw in sys.stdin:
    raw = raw.strip()
    if not raw:
        continue
    try:
        req = json.loads(raw)
    except Exception:
        continue
    try:
        send({"id": req.get("id"), "result": handle(req)})
    except Exception as e:  # erro num pedido não derruba o servidor
        send({"id": req.get("id"), "error": "%s: %s" % (type(e).__name__, e)})
