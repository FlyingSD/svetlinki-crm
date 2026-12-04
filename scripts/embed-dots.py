import sys

def escape_for_template_literal(s):
    return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")

with open("depcruise-folders.dot", "r", encoding="utf-8") as f:
    folders_dot = escape_for_template_literal(f.read())

with open("depcruise-archi.dot", "r", encoding="utf-8") as f:
    archi_dot = escape_for_template_literal(f.read())

with open("depcruise-graph.dot", "r", encoding="utf-8") as f:
    full_dot = escape_for_template_literal(f.read())

with open("docs/dependency-graph.html", "r", encoding="utf-8") as f:
    html = f.read()

html = html.replace("dots.folders = `FOLDERS_DOT`;", "dots.folders = `" + folders_dot + "`;")
html = html.replace("dots.archi = `ARCHI_DOT`;", "dots.archi = `" + archi_dot + "`;")
html = html.replace("dots.full = `FULL_DOT`;", "dots.full = `" + full_dot + "`;")

with open("docs/dependency-graph.html", "w", encoding="utf-8") as f:
    f.write(html)

print(f"Done. HTML size: {len(html):,} bytes")
