# Phase 8: Fragetypen und Datenmodell

## Ausgangsmodell

- `polls` enthielt Frage, Event, Status, Aufruf- und Abstimmungszähler sowie die aktuell markierte Option.
- `pollOptions` enthielt die Antwortoptionen und je einen aggregierten Stimmenzähler.
- Eine Abstimmung erhöhte jede gewählte Option und `polls.votes` einmal. Die Auswahl wurde nicht als Einzelantwort gespeichert.
- Die Choice-Oberfläche erlaubte mehrere Checkbox-Auswahlen; deshalb behandeln migrierte Choice-Polls fehlende Settings weiterhin als Mehrfachauswahl.
- Reset setzte `pollOptions.votes` und `polls.votes` auf null. Ein Export war nicht vorhanden.
- Standard-, Vote-, Moderator- und Ergebnis-Embeds sowie Balken-, Kreis- und Ringansicht arbeiteten ausschließlich mit Optionsdaten.

## Modell ab Phase 8

`polls` ergänzt `question_type`, `settings_json` und `theme`. Die Migration setzt bestehende Datensätze durch Datenbank-Defaults auf `choice` und `default`.

`pollResponses` speichert Einzelantworten für Wordcloud, Skala, Kurzantwort und Ranking. Wordcloud-Begriffe werden mit einem anonymen Browser-Token zur Kontingentprüfung und einem separaten Normalisierungswert gespeichert; Teilnehmer-Tokens werden nie über öffentliche Poll-Daten ausgeliefert. Quiz speichert zusätzlich die abgegebene Optionsmenge und deren Korrektheit; seine Optionsverteilung bleibt wie Choice aggregiert. Choice behält bewusst die bestehende Aggregatlogik.

Der Reset löscht nun zusätzlich alle `pollResponses` des Polls. Ergebnisse werden je Typ aus den Rohantworten aggregiert. Textantworten und Quiz-Lösungen werden im öffentlichen Poll-Call erst gemäß den jeweiligen Freigabe-Settings ausgeliefert.
