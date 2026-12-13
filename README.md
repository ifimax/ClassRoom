# CLASSROOM – privates Klassenportal

CLASSROOM ist ein kleines Webportal für eine Klasse: Materialien (Fotos/PDFs), Hausaufgaben, Stundenplan, Neuigkeiten, Suche, Kommentare, freiwillige Abwesenheitsmeldungen und Adminbereich.

## Architektur
- Frontend: HTML/CSS/JavaScript
- Hosting: GitHub + Vercel (kostenlose Einstiegsangebote, Limits beachten)
- Auth, Datenbank und privater Dateispeicher: Supabase
- Zugriff: Konto + serverseitig geprüfter Klassen-Code
- Dark/Light Mode

## Vor dem Start: Datenschutz
Bitte nicht ohne Zustimmung der Schule bzw. einer verantwortlichen Lehrkraft mit echten Schülerdaten starten. Keine Noten, Diagnosen, Atteste, privaten Telefonnummern, Adressen oder Fotos anderer Personen hochladen. Die Abwesenheitsfunktion ist bewusst freiwillig und soll keine Krankheitsgründe erfassen. Der Dienst ist kein offizielles Schulportal und ersetzt keine schulischen Kommunikationswege. Prüft mit einer erwachsenen verantwortlichen Person die Datenschutz- und Nutzungsbedingungen, insbesondere bei Minderjährigen.

## A. Supabase einrichten
1. Auf https://supabase.com ein kostenloses Projekt erstellen.
2. Region möglichst passend wählen und ein starkes Datenbank-Passwort sicher aufbewahren.
3. Im Projekt unter **SQL Editor → New query** den gesamten Inhalt von `supabase.sql` einfügen und ausführen.
4. Unter **Project Settings → API** die `Project URL` und den `anon`/`publishable` Key kopieren. Niemals den `service_role` Key verwenden.
5. Lege einen langen zufälligen Klassen-Code fest. Berechne dessen SHA-256-Hash (64 Zeichen, Kleinbuchstaben). Beispiel lokal mit Python:
   `python -c "import hashlib; print(hashlib.sha256(b'DEIN-LANGER-KLASSENCODE').hexdigest())"`
6. Im Supabase SQL Editor ausführen (Hash einsetzen):
   `insert into public.class_settings(id,class_code_hash) values(true,'DEIN_64_STELLIGER_HASH') on conflict(id) do update set class_code_hash=excluded.class_code_hash;`
7. Unter **Authentication → URL Configuration** später die Vercel-Domain als Site URL eintragen. Für den einfachen Start kannst du E-Mail-Bestätigung unter **Authentication → Providers → Email** deaktivieren; besser ist E-Mail-Bestätigung, wenn alle Schüler eine geeignete E-Mail-Adresse verwenden können.

## B. Code konfigurieren
1. Öffne `app.js`.
2. Ersetze `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE` durch die Project URL.
3. Ersetze `PASTE_YOUR_SUPABASE_ANON_KEY_HERE` durch den `anon`/`publishable` Key.
4. Das ist der einzige Supabase-Key, der im Browser stehen darf. Niemals `service_role` eintragen.

## C. GitHub einrichten
1. Auf https://github.com einloggen und **New repository** auswählen.
2. Repository-Name `classroom` setzen. Für private Schülerdaten ist ein privates Repository sinnvoll.
3. Die Dateien aus diesem ZIP entpacken und in das Repository hochladen: `index.html`, `styles.css`, `app.js`, `supabase.sql`, `README.md`.
4. Commit changes auswählen.

## D. Mit Vercel veröffentlichen
1. Auf https://vercel.com mit GitHub anmelden.
2. **Add New → Project** wählen und das Repository `classroom` importieren.
3. Framework Preset: **Other**; Build Command und Output Directory leer lassen (Root-Verzeichnis).
4. **Deploy** drücken. Vercel erstellt eine Webadresse.
5. Diese Adresse in Supabase unter **Authentication → URL Configuration → Site URL** eintragen. Falls E-Mail-Bestätigung aktiv ist, auch die passende Redirect URL hinzufügen.
6. Bei jeder Änderung in GitHub wird Vercel automatisch neu deployen.

## E. Ersten Admin einrichten
1. Öffne die veröffentlichte Website und registriere dich mit deinem Anzeigenamen, E-Mail, Passwort und Klassen-Code.
2. Falls E-Mail-Bestätigung aktiviert ist, bestätige deine E-Mail und melde dich an. Danach muss der Klassenbeitritt ggf. durch einen erneuten Registrierungsversuch bzw. Admin-Unterstützung abgeschlossen werden. Für den ersten Test ist es einfacher, die E-Mail-Bestätigung vorübergehend auszuschalten.
3. In Supabase → **Authentication → Users** deinen Benutzer öffnen und die UUID kopieren.
4. Im SQL Editor ausführen:
   `update public.class_members set role='admin' where user_id='DEINE-UUID';`
5. Einmal abmelden und wieder anmelden. Der Adminbereich wird sichtbar.

## F. Klassencode und Zugänge
- Teile den Klassen-Code nur direkt mit den Schülern deiner Klasse.
- Wer den Code kennt, kann sich registrieren. Ändere den Code nach Bedarf, indem du den SHA-256-Hash in `class_settings` aktualisierst.
- Wenn jemand aus der Klasse entfernt werden muss, nutze den Adminbereich.
- Ein Klassen-Code ist keine Garantie gegen Weitergabe. Bei einem echten Rollout sollte ein erwachsener Admin regelmäßig Mitglieder prüfen.

## G. Lokaler Test
Du kannst die Dateien nicht zuverlässig per Doppelklick testen, weil Browser-Module/Authentifizierung je nach Umgebung eingeschränkt sein können. Nutze Vercel Preview oder einen lokalen Webserver. Öffne danach die Website auf Smartphone, Tablet und PC.

## Aktuelle Grenzen / sinnvolle nächste Version
- Der Stundenplan ist ein gemeinsamer Eintragsbereich; es gibt noch keinen visuellen Wochenraster-Editor.
- Hausaufgaben können aktuell als erledigt markiert werden; das ist ein gemeinsamer Status.
- Die Abwesenheitsübersicht ist für freiwillige Statusmeldungen gedacht, nicht als offizieller Krankmeldeweg.
- Für eine größere Nutzung wären Moderationsregeln, Upload-Meldebutton, Rate-Limits und ein durch die Schule verantworteter Datenschutzprozess sinnvoll.
