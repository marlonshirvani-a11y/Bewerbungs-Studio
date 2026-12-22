# Bewerbungs-Studio (`application-letter-ai`)

Web-Anwendung für Bewerbungsanschreiben und Lebensläufe, ausgelegt für das statische Hosting auf **GitHub Pages** (`index.html`, `style.css`, `app.js`).

## Funktionen

* **Schnellstart & weniger Tipparbeit:**
  * 1-Klick-Autofill-Profile (z. B. Schülerpraktikum, Ausbildung IT, Werkstudent, Nebenjob).
  * Klickbare Stärken-Chips, `<datalist>`-Stellenvorschläge und automatische Entwurfsspeicherung.
* **Anschreiben & natürlicher Stil:**
  * Generierung über die Groq-API mit Anweisungen für einen klaren, bodenständigen und möglichst menschlichen Schreibstil ohne typische KI-Floskeln.
  * Automatischer lokaler Vorlagen-Fallback ohne API-Key, falls Anfragen fehlschlagen oder der `local`-Modus gewählt wird.
* **Zusatzhilfen für Bewerbungen:**
  * **Was fehlt noch? (KI-Check):** Hinweise auf fehlende Angaben, Erfahrungen oder Passung zur Stellenanzeige.
  * **Firma prüfen:** KI-Hinweise und Websuch-Link zum schnellen Gegenprüfen von Standort und Kontaktwegen.
  * **Lebenslauf in neuem Fenster:** Öffnet eine Druck-/PDF-Ansicht (`window.print()`) inklusive Profilbild-Vorschau und optionalem PDF-Hinweis.
* **Kostenschutz & Konto/Admin:**
  * Tägliches KI-Limit pro Nutzer (`dailyAiLimitPerUser`) zum Schutz vor unerwarteten Anfragen.
  * E-Mail-Login/Registrierung sowie Admin-Ansicht (vorbereitet für Supabase mit lokalem Fallback für Tests).

## Anpassbare Konfiguration (`app.js`)

In `APP_CONFIG` und den Hilfsobjekten in `app.js` lassen sich zentrale Werte anpassen:

* `groqApiKey` & `groqModel`: API-Schlüssel und verwendetes Groq-Modell.
* `dailyAiLimitPerUser`: Maximal zulässige KI-Anfragen pro Nutzer und Tag.
* `supabaseUrl` & `supabaseAnonKey`: Zugangsdaten für eine externe Datenbank-/Auth-Anbindung.
* `demoAdminUser` & `demoAdminPass`: Zugangsdaten für die lokale Admin-Ansicht im Testbetrieb.
* `AUTOFILL_PROFILES` & `QUICK_STRENGTHS`: Vorlagen und Schnellauswahl-Stärken für das Formular.

## Einbau auf GitHub (Web-Editor)

1. Öffne im Repository `application-letter-ai` die Datei **`README.md`** (oder lege sie über **Add file → Create new file** an).
2. Klicke auf das **Stift-Symbol** (*Edit this file*), füge den Inhalt ein und speichere über **Commit changes...**.
3. Prüfe unter **Settings → Pages**, dass `Deploy from a branch` (`main` / `/ (root)`) aktiv ist, und lade die Live-Seite bei Bedarf mit `Strg + Shift + R` (`Cmd + Shift + R`) neu.

## Hinweise, Sicherheit & Einschränkungen

* **Sicherheit im Frontend:** GitHub Pages liefert statische Dateien aus. Werte wie ein API-Key oder Passwörter im Frontend-Code sind im Browser einsehbar. Für den Produktivbetrieb mit echten Nutzerdaten sollten Datenbankzugriffe, Rollen/Rechte und ggf. API-Aufrufe über ein geschütztes Backend/Datenbank-Setup (z. B. Supabase) abgesichert werden.
* **Datenprüfung:** Von der KI vorgeschlagene Firmeninfos (Standort, Kontakt) sowie aus PDFs extrahierte Textauszüge sollten vor dem Absenden kurz geprüft werden; reine Bild-PDFs ohne Textschicht lassen sich ohne OCR nicht direkt auslesen.
