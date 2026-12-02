# Changelog

Alle relevanten Änderungen an diesem Projekt. Format nach [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach [SemVer](https://semver.org/lang/de/).

## [1.0.1] – 2026-12-02

### Geändert
- Lizenz auf MIT umgestellt, Repository öffentlich.
- Projektneutrale Formulierungen in README und Changelog.

## [1.0.0] – 2026-12-02

Erstes eigenständiges Release (vorher als `0.1.0` Teil eines Kundenprojekts).

### Hinzugefügt
- Konfiguration über `AUTO_SLUG_COLLECTIONS` (`collection:quellfeld[:slugfeld]`) statt hart codierter Collections.
- Frei wählbares Slugfeld, Primärschlüssel wird aus dem Schema gelesen.
- Start-Log mit aktiven Collections, Warnungen bei fehlender oder ungültiger Konfiguration.
- Unit-Tests (`node --test`), CI- und Release-Workflow.

### Geändert
- **Breaking:** Ohne `AUTO_SLUG_COLLECTIONS` ist der Hook inaktiv.
- Host auf Directus `^12.0.0`, `@directus/extensions-sdk` 18.1.2, Node 22.
- Bundle ohne SDK-Laufzeit (~2 KB statt ~47 KB).

### Behoben
- Ein Update mit geändertem Quellfeld hat einen bestehenden Slug überschrieben (URL-Wechsel). Bestehende Slugs bleiben jetzt erhalten, wie dokumentiert.
- Batch-Updates mehrerer Items vergeben keinen identischen Slug mehr.
