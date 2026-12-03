# GreenSkill demos

Jeux de démo contrôlés pour `gs bench --manifest demo.json` (before/after, stdout
byte-identique, sans sleep artificiel ni dépendance réseau externe).

| Dossier | Règle | Ressource |
|---|---|---|
| `cs-string-concat/` | `cs.string-concat-loop` | CPU / mémoire |
| `js-await-in-loop/` | `js.await-in-loop` | réseau (HTTP local) |
| `js-json-deep-clone/` | `js.json-deep-clone` | CPU / mémoire |
| `py-list-membership/` | `py.list-membership-loop` | CPU |
| `py-sqlite-n-plus-one/` | `py.sqlite-n-plus-one` | DB |
| `java-string-concat-loop/` | `java.string-concat-loop` | CPU / mémoire |
| `c-strlen-loop/` | `c.strlen-in-loop-condition` | CPU |

Chaque dossier contient `before` / `after`, `demo.json` (argv, pas de shell) et un
README FR (5 lignes) avec une mesure préliminaire `/usr/bin/time`.
Toolchains : node, python3, dotnet 10, javac/java, gcc (offline).
