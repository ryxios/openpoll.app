# Task: Embed Builder und Themes

## Ziel

OpenPoll soll eine einfache Oberfläche erhalten, mit der alle relevanten
Embed-Links direkt aus der Anwendung erzeugt werden können.

Zusätzlich sollen einfache Themes für Vote-Seiten und Embeds unterstützt
werden.

Diese Aufgabe verändert keine Fragetypen und keine Teilnehmerlogik.

------------------------------------------------------------------------

# Scope

## Implementieren

-   Embed-Link-Generator in der Oberfläche
-   URL-Erzeugung
-   iframe-Code-Erzeugung
-   Markdown-Code-Erzeugung
-   Theme-Unterstützung
-   Anzeigeoptionen für Embeds

## Nicht implementieren

Nicht verändern:

-   Voting-Logik
-   Ergebnisse
-   SSE
-   API
-   Authentifizierung
-   neue Fragetypen
-   Nicknames

------------------------------------------------------------------------

# 1. Embed Link Builder

Die Lehrperson soll Embed-Links ohne manuelles Erstellen von URLs
erzeugen können.

Benötigte Funktionen:

-   Typ auswählen:

    -   Abstimmung
    -   Ergebnis
    -   Moderator

-   Theme auswählen

-   Anzeigeoptionen setzen

-   URL kopieren

-   iframe kopieren

-   Markdown kopieren

------------------------------------------------------------------------

# 2. Unterstützte Links

Unterstützen:

Vote:

    /embed/poll/{id}/vote

Ergebnis:

    /embed/poll/{id}/results

Moderator:

    /embed/poll/{id}/moderator

Bestehende Routing-Struktur verwenden.

------------------------------------------------------------------------

# 3. URL Parameter

Unterstützte Parameter:

    theme
    compact
    transparent
    scale
    showQuestion
    showStatus
    showVotes
    showPercentages

Beispiel:

    /embed/poll/abc123/results?theme=classroom&compact=true&scale=1.2

------------------------------------------------------------------------

# 4. iframe Generator

Erzeugen:

``` html
<iframe
 src="GENERATED_URL"
 width="100%"
 height="500"
 frameborder="0">
</iframe>
```

Anforderungen:

-   direkt kopierbar
-   keine Tokens
-   keine privaten Daten

------------------------------------------------------------------------

# 5. Markdown Generator

Erzeugen:

``` md
<iframe src="GENERATED_URL"></iframe>
```

Bestehende Projektkonventionen verwenden.

------------------------------------------------------------------------

# 6. Themes

Implementieren:

-   default
-   classroom
-   dark
-   pastel

Themes gelten für:

-   Vote-Seite
-   Ergebnis-Embeds

------------------------------------------------------------------------

# 7. Theme Umsetzung

CSS Variablen verwenden:

``` css
--poll-background
--poll-surface
--poll-text
--poll-accent
--poll-muted
```

Keine Theme-Farben direkt in Komponenten schreiben.

------------------------------------------------------------------------

# 8. Theme Priorität

Priorität:

1.  URL Parameter
2.  gespeichertes Poll Theme
3.  Default

------------------------------------------------------------------------

# 9. Tests

Prüfen:

-   Embed URL wird korrekt erzeugt.
-   Parameter werden korrekt gesetzt.
-   Copy Buttons funktionieren.
-   iframe enthält korrekte URL.
-   Markdown enthält korrekte URL.

Themes prüfen:

-   default
-   classroom
-   dark
-   pastel

Sicherheit:

-   keine API Keys in URLs
-   keine Auth Tokens im iframe
-   keine privaten Daten

------------------------------------------------------------------------

# Abschlussbericht

Nach Abschluss berichten:

## Geändert

Liste aller Dateien.

## Migrationen

Falls vorhanden:

-   Name
-   Zweck

## Tests

    pnpm check
    pnpm build
    pnpm test

## Manuell geprüft

-   Embed Builder
-   iframe Copy
-   Markdown Copy
-   Themes

## Offene Punkte

Nicht implementierte Funktionen.
