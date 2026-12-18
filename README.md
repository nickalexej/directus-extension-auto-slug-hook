# directus-extension-auto-slug-hook

Directus-Hook, der Slugs **serverseitig** aus einem Quellfeld erzeugt (z. B. `titel` → `slug`).
Welche Collections betroffen sind, steuert die Umgebungsvariable `AUTO_SLUG_COLLECTIONS` – der Code selbst ist projektneutral.

- Host: Directus `^12.0.0` · Node 22 · Typ `hook` (`items.create`, `items.update`)
- Lizenz: [MIT](LICENSE)
- Versionierung: [SemVer](https://semver.org/lang/de/), Änderungen in [CHANGELOG.md](CHANGELOG.md)

## Verhalten

- Slug wird nur gesetzt, wenn das Item **noch keinen** hat. Manuell gesetzte Slugs bleiben unangetastet.
- **Create:** Slug aus dem Quellfeld → Eindeutigkeit prüfen → in den Payload schreiben.
- **Update:** Hat das Item schon einen Slug, passiert nichts – auch wenn sich der Titel ändert (URLs bleiben stabil). Ist der Slug leer bzw. wird er im Payload geleert, wird er neu erzeugt.
- **Kollisionen:** automatisch `-2`, `-3`, … anhängen. Mit Datumsfeld (siehe Konfiguration) zuerst Monat und Jahr: `titel-2027-08`, erst danach `titel-2027-08-2`. Enthält der Titel das Datum schon, wird es nicht doppelt angehängt.
- **Batch-Updates** (mehrere Keys auf einmal) werden ignoriert, damit nicht mehrere Items denselben Slug bekommen.
- **Slugify:** Kleinbuchstaben, `ä→ae`, `ö→oe`, `ü→ue`, `ß→ss`, `&→und`, Akzente entfernt (NFKD), nur `[a-z0-9-]`.

## Konfiguration

```env
AUTO_SLUG_COLLECTIONS=news:titel,events:titel::datum_start,marken:name
```

Format pro Eintrag: `collection:quellfeld[:slugfeld[:datumsfeld]]` – Slugfeld ist standardmäßig `slug` (auch wenn es leer bleibt, wie in `events:titel::datum_start`), der Primärschlüssel wird aus dem Schema gelesen. Das optionale Datumsfeld (Date, DateTime oder Timestamp) liefert bei Kollisionen den Suffix `JJJJ-MM`. Gelesen wird der gespeicherte Wert ohne Zeitzonen-Umrechnung.

| Beispiel | Bedeutung |
|---|---|
| `news:titel` | `news.slug` aus `news.titel` |
| `produkte:name:url_slug` | `produkte.url_slug` aus `produkte.name` |
| `events:titel::datum_start` | `events.slug` aus `events.titel`, bei gleichem Titel `…-2027-08` aus `datum_start` |

Beim Start loggt der Hook `[auto-slug] active for: …`. Fehlt die Variable oder ist sie leer, loggt er eine Warnung und bleibt inaktiv. Ungültige Einträge werden mit Warnung übersprungen.

> Directus castet kommagetrennte ENV-Werte zu Arrays – das ist berücksichtigt. Collection-Namen wie `string`, `json`, `number`, `boolean`, `array` oder `regex` funktionieren nicht, weil Directus sie als Cast-Präfix liest.

### Pflichtfeld-Falle

Ist das Slugfeld in Directus als **Pflichtfeld** markiert, blockiert das Data Studio den Submit schon im Browser – der Request erreicht den Hook nie. Slugfelder der konfigurierten Collections daher auf `required: false` setzen und die Feldnotiz z. B. so formulieren:

> Wird beim Speichern automatisch aus dem Titel erzeugt. Kann manuell überschrieben werden.

## Entwicklung

```bash
fnm use            # Node 22 laut .nvmrc
npm ci
npm test           # node:test, ohne Directus
npm run build      # → dist/index.js
npm run dev        # Watch-Build
```

## Deployment

Directus lädt Extensions aus `/directus/extensions/<name>/` (benötigt: `package.json` + `dist/`).

### Aus einem Release

```bash
gh release download v1.0.0 -R nickalexej/directus-extension-auto-slug-hook -p '*.tgz'
mkdir -p <extensions>/directus-extension-auto-slug-hook
tar -xzf directus-extension-auto-slug-hook-1.0.0.tgz --strip-components=1 -C <extensions>/directus-extension-auto-slug-hook
```

### Aus dem lokalen Build

```bash
rsync -av --delete package.json dist <host>:<extensions>/directus-extension-auto-slug-hook/
```

Danach ENV-Variable im `docker-compose.yml` der Instanz setzen und den Container neu erstellen (`docker compose up -d`, ein reiner `restart` übernimmt keine neuen ENV-Werte). Ohne `EXTENSIONS_AUTO_RELOAD` ist ein Neustart nötig. Prüfen: `docker logs <container> | grep -E "Loaded extensions|auto-slug"`.

## Release

1. `CHANGELOG.md` ergänzen, `npm version <patch|minor|major>` (erstellt Commit + Tag `vX.Y.Z`)
2. `git push --follow-tags`
3. GitHub Action baut, testet und hängt das `.tgz` an das Release.
