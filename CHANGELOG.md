# Änderungen

## v1.0.0-rc.73 – 2026-12-29

### Konstruktion
- **Abrundungen in der Skizze gleichsetzen**: Die Radius-Etiketten abgerundeter Ecken lassen sich anklicken (Strg- oder Umschalt-Klick für mehrere). „Gleich“ verknüpft die gewählten Abrundungen – ein neuer Wert an einer gilt für alle, das Etikett zeigt „=“. Ein Rechtsklick auf ein Etikett bietet „Wert ändern …“, „Alle Abrundungen dieses Umrisses gleich“, „Gewählte Abrundungen gleich“ und „Gleichheit lösen“.
- **Mehrfachauswahl in der Skizze mit Strg**: Strg-Klick (am Mac Befehlstaste) wählt wie Umschalt-Klick weitere Elemente dazu.

### Fertigung
- **Parameter in der Fertigung**: „Parameter ändern“ steht jetzt auch in der Gruppe VERWALTEN; die Parametertabelle öffnet sich, ohne den Arbeitsbereich zu wechseln.
- **Schnittdaten mit Parametern**: Die Schnittdaten einer Operation (Drehzahl, Vorschübe) nehmen Parameternamen und Rechenausdrücke an, z. B. „vorschub*1.5“. Der Ausdruck bleibt gespeichert und folgt dem Parameter; beim Tippen erscheint die Liste der passenden Parameter.

### Sprachen
- **Beispielprojekte in der gewählten Sprache**: Namen von Operationen, Werkzeugen, Körpern und Features der Beispiele werden beim Laden übersetzt.
- **Zusammengesetzte Texte**: Namen mit Nummer („Skizze12“), mit Tastenkürzel in Klammern, mit „ · “ verbundene Angaben und „Name – Meldung“ werden Teil für Teil übersetzt; Werkzeugbezeichnungen ebenso.
- 81 fehlende Texte ergänzt, vor allem Namen von Normteilen und Profilen – in allen 26 Sprachen.

## v1.0.0-rc.72 – 2026-12-28

### Konstruktion
- **Parameternamen beim Tippen**: In Skizzenmaßen und in allen Zahlenfeldern erscheint unter dem Feld eine Liste der passenden Parameter mit ihrem Wert. Pfeiltasten wählen, Tab oder Enter übernimmt den Namen, Esc schließt die Liste.
- **Parameter bei geöffneter Skizze ändern**: „Parameter ändern“ steht jetzt auch in der Skizzenleiste; der Eintrag „Parameter“ im Browser öffnet die Tabelle ebenfalls, ohne die Skizze zu verlassen. „Zurück zur Skizzenpalette“ oder ein Klick in die Skizze zeigt wieder die Palette.
- **Parameter aus einem Maß anlegen**: „breite=10mm“ im Wertfeld eines Skizzenmaßes legt den Parameter „breite“ an und verknüpft das Maß mit ihm. Gibt es den Namen schon, fragt das Programm vor dem Überschreiben nach.
- **Radius von Abrundungen in der Skizze**: Abgerundete Ecken eines Linienzugs oder Rechtecks tragen ihren Radius als Etikett. Ein Doppelklick ändert den Wert – als Zahl, Parameter oder Rechenausdruck; 0 entfernt die Abrundung. Das Bemaßungswerkzeug öffnet auf einer Abrundung dasselbe Feld. Bisher ließ sich der Radius nur in der Punktliste der Kontur ändern.
- **Verlauf abspielen**: Wird die Zeitleiste während des Abspielens kürzer (Rückgängig, gelöschtes Feature), endet das Abspielen sauber statt mit einem Fehler.

### Rendern
- **Szeneneinstellungen**: Die Vorschaubilder der Umgebungen waren leer; sie werden wieder angezeigt.

## v1.0.0-rc.71 – 2026-12-28

### Konstruktion
- **Skizzenmaße mit Parametern und Rechenausdrücken**: Ein Maß nimmt wieder einen Parameternamen („p1“, „p1*2“) oder eine Rechnung („5+5“) an. Ausdrücke mit Parametern bleiben mit dem Parameter verknüpft; bisher meldete das Maß „NaN“.
- **Maß per Doppelklick ändern**: funktioniert jetzt auch in Firefox.
- **Liste der Abhängigkeiten und Bemaßungen**: Das Wertfeld verliert beim Anklicken nicht mehr den Fokus.

## v1.0.0-rc.70 – 2026-12-25

### Fertigung
- **2D-Adaptiv und Adaptives Schruppen, geschwungene Rückwege**: Der Weg vom Ende eines Schnitts zum Anfang des nächsten war eine gerade Linie – in engen Taschen ergab das ein Sägezahnmuster. Jetzt verlässt das Werkzeug den Schnitt in einem Bogen zur freigeräumten Seite und trifft den nächsten Schnitt in dessen Richtung. Mit „Abhebhöhe“ (Reiter „Verknüpfung“) hebt es auf dem Rückweg um dieses Maß ab und ist wieder unten, bevor es das Material erreicht. Wo für den Bogen kein Platz ist, bleibt es beim geraden Weg.
- **2D-Adaptiv und Adaptives 3D-Schruppen, „Beide Richtungen“**: Die Schnitte laufen abwechselnd im Gleich- und Gegenlauf; der nächste Schnitt beginnt dort, wo der letzte endete. Das spart die Rückwege (im Test 486 mm statt 557 mm Weg in einer Tasche 25 × 30 mm).
- **2D-Adaptiv, „Minimaler Schneidradius“**: Innenecken einer Bahn werden mit diesem Radius gerundet statt mit dem bisher festen Wert.
- **Adaptiv, „Helix-Rampendurchmesser“**: Der Durchmesser der Eintauchhelix lässt sich vorgeben (Reiter „Verknüpfung“, Materialeinfahrt). Ohne Angabe gilt wie bisher der Wert, der zum Werkzeug und zum Platz passt.
- **Adaptiv, „Nut-Freiräumen verwenden“** (2D-Adaptiv, Reiter „Durchgänge“): Nach dem Eintauchen räumt das Werkzeug zuerst eine Nut der eingestellten Breite längs durch den Bereich und arbeitet sich dann von der Nut aus zu den Wänden – in einer rechteckigen Tasche werden die Schnitte danach gerade und parallel.
- **Adaptiv, Verknüpfung**: „Maximaler Flächenkontaktabstand“ (längere Wege fährt das Werkzeug über die Rückzugshöhe), „Minimaler Flächenkontaktabstand“ (Abstand zu den Wänden auf dem Rückweg), „Werkzeug unten halten“ als Stufe von „Nie“ bis „Immer“ und „Verbindungsvorschub“ als eigener Vorschub für die Rückwege (ohne Angabe der Übergangsvorschub des Werkzeugs).
- **Adaptiv, Materialeinfahrt**: „Rampenverjüngungswinkel“ (die Helix wird nach unten enger) und „Minimaler Rampendurchmesser“ (kleinster Durchmesser der Helix; wo sie nicht hineinpasst, wird dort nicht eingetaucht).
- **2D-Tasche, neue Optionen im Reiter „Durchgänge“**: „Morph-Spiralen-Bearbeitung verwenden“ (eine durchgehende Spirale von innen bis zur Wand statt einzelner Ringe; bei Taschen mit Inseln bleibt es bei den Ringen), „Beide Richtungen“ (jeder zweite Ring läuft andersherum), „Reihenfolge beibehalten“ (jede Tasche wird in der Reihenfolge der Auswahl ganz fertig geräumt), „Glättungsabweichung“ (rundet die Ecken der Räumringe, der Ring an der Wand bleibt genau) und „Querzustellungsspitzen zulassen“ (ausgeschaltet wird die seitliche Zustellung so begrenzt, dass in den Ecken kein Grat zwischen zwei Ringen stehen bleibt).
- **2D-Tasche, Helix-Einfahrt**: „Minimaler Rampendurchmesser“ (wo die volle Helix keinen Platz hat, wird eine kleinere bis zu diesem Durchmesser genommen), „Maximale Rampentiefenzustellung“ (höchstens so tief je Umlauf, auch beim Adaptiv) und „Radialer Helix-Sicherheitsabstand“ (Abstand der Helix zur Wand, auch beim Adaptiv). Liegt der Anfang des innersten Rings dort, wo die Helix Platz hat, taucht das Werkzeug jetzt direkt um diesen Punkt ein – bisher saß die Helix am Rand dieses Bereichs, und der Weg zum Ring ging durchs volle Material.
- **2D-Kontur**: „Kompensationsradius-Zugabe“ (bei Korrektur an der Steuerung werden Innenecken um dieses Maß gerundet, damit auch ein größerer Fräser passt) und „Endabstand Ein-/Ausfahrt“ (das letzte Stück vor der Ausfahrt läuft schon im Ausfahrvorschub).
- **Adaptives 3D-Schruppen, neue Optionen**: „Fräsrichtung“, „Minimaler Schneidradius“, „Nut-Freiräumen verwenden“, „Feinzustellung“ (bisher nur beim 3D-Räumen), „Flachbereichserkennung“ (jede ebene Fläche des Teils bekommt eine eigene Ebene, damit das Aufmaß dort stimmt), „Minimale Tiefenzustellung“, „Minimaler axialer Eingriff“ (Ebenen, die weniger abnehmen würden, entfallen), „Ordnen nach Tiefe / Bereich“ (nach Bereich wird jede Tasche bis zum Boden geräumt, bevor die nächste beginnt), „Kavitäten bearbeiten“ (ausgeschaltet wird nirgends von oben eingetaucht – geschlossene Taschen bleiben stehen) und „Vorbohrpositionen“.
- **3D-Parallel mit freiem Bahnwinkel**: „Bearbeitungsrichtung“ ist jetzt ein Winkel (0° = entlang X, 90° = entlang Y, jeder Wert dazwischen); die zusätzlich um 90° gedrehten Bahnen, Auf-/Abwärtsfräsen und Rundungen gelten auch dort.
- **3D-Spirale, „Spiralmodus“**: Spirale, Spirale mit Kreisen (ein voller Kreis an der inneren und der äußeren Begrenzung) oder konzentrische Kreise. **Morph-Spirale** mit „Im Uhrzeigersinn“.
- **3D-Tasche und 3D-Räumen (Versatz)**: „Beide Richtungen“, „Morph-Spiralen-Bearbeitung verwenden“, „Glättungsabweichung“, „Feinzustellung“, „Flachbereichserkennung“, „Minimale Tiefenzustellung“, „Minimaler axialer Eingriff“ und „Ordnen nach Tiefe / Bereich“ – wie beim adaptiven 3D-Schruppen.
- **3D-Kontur und Materialeinfahrt mit „Flachbereichserkennung“**: Auf der Höhe jeder ebenen Fläche des Teils liegt eine zusätzliche Ebene – die Wand wird bis genau auf den Absatz geschlichtet.
- **Leitkurven-Blend mit „Spirale“**: Zwischen zwei geschlossenen Leitkurven wird aus den Bahnen eine durchgehende Spirale.
- **Bohren, Reihenfolge „Von innen nach außen“**: die Bohrung in der Mitte des Bohrbilds zuerst, dann nach außen.
- **Drehen, drei neue Operationen**: „Stechdrehen Schruppen“ (die Kontur mit dem Stechmeißel vorstechen, Einstich neben Einstich, mit Aufmaß und Entspantiefe), „Stechdrehen Schlichten“ (die Kontur mit dem Stechmeißel von beiden Seiten abwärts bis zum tiefsten Punkt) und „Fase drehen“ (vordere Kante und Schultern unter 45° anfasen, Bereich in Z wählbar).
- **Drehen, Gruppe „Bauteilhandhabung“** im Menüband: Gegenspindel greifen, Stangenrückzug (neu), Gegenspindel zurück, Stangenvorschub und Werkzeugaufruf. Der NC-Code dieser Funktionen ist von Maschine zu Maschine verschieden und wird in der Operation eingetragen.
- **3D-Steil & Flach**: „Spirale“ (geschlossene Höhenlinien kommen von der Ebene darüber herunter, ohne Absatz an der Wand), „Spitzenhöhe (steil)“ statt fester Zustellung und „Versätze glätten“ für die flachen Bahnen in HSC-Kontur.
- **3D-Flach**, Art „Versatz“: „Glättungsabweichung“ rundet die Ecken der inneren Bahnen.
- **Entgraten**: „Tangentiale Verlängerung“ (offene Kanten über beide Enden hinaus, soweit das Werkzeug frei bleibt) und „Richtung umkehren“.
- **Reiter „Überprüfung“** in der Fertigung: WKS antasten, Antastgeometrie (ein Maß mit dem Taster gegen eine Toleranz prüfen – legt die Antast-Operation gleich als Prüfung an), Manuelle NC und Meldung für den Bediener.
- **Drehen, mehr Einstellungen**: Plandrehen mit Richtung (von außen nach innen oder umgekehrt) und reduziertem Vorschub zur Mitte; Einstechen und Abstechen mit Entspantiefe, Abstechen mit reduziertem Vorschub zur Mitte; Stechdrehen Schruppen mit Richtung; Stechdrehen Schlichten mit mehreren Querzustellungen und Federschnitt; Fase drehen mit Fasenwinkel und umgekehrtem Durchgang.
- **Drehen, „Kontur drehen“**: die Werkzeugspitze folgt den Kurven einer Skizze, die in einer Ebene durch die Drehachse liegt – mit Querzustellungen, Aufmaß, Federschnitt, umkehrbarer Richtung und Rückzug auf der Kurve.
- **Antasten, „Fläche prüfen“**: eine ebene Fläche an mehreren Punkten in Z gegen eine Toleranz messen (Anzahl der Messpunkte, Randabstand, Reihenfolge umkehren); ausgegeben wird der Prüfzyklus der Steuerung an jedem Punkt.
- **Bauteilhandhabung mit Werten**: Gegenspindel greifen und zurück, Stangenrückzug und Stangenvorschub haben Felder für Position, Vorschub, Spindeldrehzahl (oder Spindeln anhalten) und Verweilzeit; im eingetragenen NC-Code stehen {z}, {f}, {s} und {dwell} für diese Werte.
- **Gewindedrehen**: Federschnitte, mehrgängige Gewinde und Zustellwinkel (Flankenzustellung).
- **Einstechen (Drehen)**: Verweilen am Nutgrund vor dem Rückzug.
- **Schruppen (Drehen)**: gleichmäßige Schnitttiefen, Start Z, Innenradius als Grenze und „Ohne Hinterschnitt“ (Einstiche bleiben für das Stechwerkzeug stehen).
- **Drehen**: Rohteilabstand je Operation einstellbar (Reiter „Verknüpfung“).
- **Menüs der Fertigung**: „Berechnen“ (alle Werkzeugwege neu erzeugen), „Neuer Ordner“, „Neues Muster“ und „Durchgänge löschen“ im Menüband; Gruppe „Prüfen“ mit Messen, Schnitt, Zugänglichkeit, Mindestradius, Entformung, Zebra, Krümmungskamm und Isokurven auch in der Fertigung.
- **Additive Fertigung (neuer Reiter „Additiv“)**: Körper und Netze in Schichten zerlegen und als G-Code für FFF-Drucker ausgeben – mit Wänden, Deck- und Bodenschichten, Füllung nach Füllgrad, Stützen unter Überhängen, Schürze oder Rand, Temperaturen, Geschwindigkeiten und Rückzug. Die Vorschau zeigt jede Schicht mit farbigen Bahnarten, lässt den Druck ablaufen und nennt Filamentlänge, Gewicht und Druckzeit. „Neues Setup aus G-Code“ lädt eine fertige Datei zur Ansicht.
- **Mit Maschine simulieren**: Die Simulation zeigt auf Wunsch Tisch, Spindelkopf und den Verfahrbereich der Maschine des Setups (Drehen: Futter mit Backen) und meldet, wenn das Programm die Verfahrwege überschreitet.
- **Rohteil im Prozess**: zeigt das Rohteil so, wie es nach der gewählten Operation aussieht.
- **Ein-/Ausfahrten und Verbindungen**: Einfahrt, Ausfahrt, Rückzugsrichtlinie, Sicherheitsabstand und Abhebhöhe für eine Operation, ein Setup oder das ganze Dokument auf einmal ändern.
- **Anfahrpositionen verschieben**: am Modell anklicken, wo die Bahn der gewählten Operation beginnen soll.
- **Fertigungsdaten einfügen**: Setups mit Operationen und Werkzeugen aus einer anderen WerkFab-Datei in das Dokument holen – bei gleichem Modell samt Geometrieauswahl.
- **Drehen, konstante Schnittgeschwindigkeit**: Im Reiter „Werkzeug“ jeder Drehoperation gibt es „Konstante Schnittgeschwindigkeit verwenden“ mit Schnittgeschwindigkeit und maximaler Spindeldrehzahl. Das NC-Programm schaltet dafür auf G96 mit Drehzahlgrenze (Fanuc und Okuma: G50 S…, LinuxCNC: G96 D…). Gewinde und Bohren auf der Drehachse laufen immer mit fester Drehzahl. Die Vorlage steht im Postprozessor-Editor.
- **Drehen, Vorschub pro Umdrehung**: „Vorschub pro Umdrehung verwenden“ gibt den Vorschub in mm je Umdrehung aus (Fanuc G99, sonst G95); die nächste Operation ohne den Schalter stellt wieder auf Vorschub pro Minute.
- **Drehen, Spindelrotation**: Im Uhrzeigersinn (M3) oder gegen den Uhrzeigersinn (M4) je Operation.
- **Drehen, „Aufmaß Z“** (Schruppen, Schlichten): eigenes Aufmaß entlang der Achse – Schultern und Planflächen behalten es, die Durchmesser nicht.
- **Drehen, „Außenradius“** (Schruppen): Die Schnitte beginnen an diesem Radius statt am Rohteil.
- **Konturschlichten**: „Start Z“ und „Anzahl der Querzustellungen“ mit „Querzustellung“ – mehrere Schlichtdurchgänge, der letzte auf Maß.
- **Einstechen**: „Weitere Positionen Z“ sticht dieselbe Nut an mehreren Stellen.
- **Schruppen (Drehen), „Restmaterialbearbeitung“**: schruppt nur dort, wo die Drehoperationen davor Material stehen gelassen haben.
- **Konturschlichten**: „Richtung“ (von vorne nach hinten oder von hinten nach vorne) und „Nutunterdrückung“ – Einstiche und Freistiche werden überfahren.
- **Manuelle Prüfung** (Reiter „Überprüfung“): Merkmale mit Sollmaß und Toleranzen anlegen, die von Hand gemessen werden; „Manuelles Prüfen aufzeichnen“ nimmt die Istwerte auf, bewertet sie und speichert den Prüfbericht als CSV-Datei.
- **Gravieren / Kurve**: „Reihenfolge beibehalten“ (Kurven in der Reihenfolge der Skizze), „Beide Richtungen“ (abgeschaltet läuft jede Tiefe in Kurvenrichtung) und „Fase“ mit Fasenbreite und Fasenspitzenversatz – ein Fasenfräser neben der Kurve bricht die Kante in einem Durchgang.
- **Gewindefräsen, „Richtung“**: Gleichlauf (von unten nach oben) oder Gegenlauf (von oben nach unten).
- **Bohrungen erkennen, „Aktion“ je Bohrungsgruppe**: Einfaches Bohren, Anbohren und Bohren, Bohren und Fase oder alles zusammen – unabhängig von den Schaltern für das ganze Fenster.
- **Abstechen, „Eilgangrückzug zulassen“**: abgeschaltet verlässt das Werkzeug den Schnitt im Vorschub.
- **Abstechen, „Schlichtdurchgänge“**: erst ein Schnitt neben dem Teil, der einen Kern stehen lässt, dann der Schnitt am Maß, der die Fläche schlichtet und das Teil abtrennt.
- **Gewindedrehen, „Gewindeende ausblenden“**: über die letzte Steigung läuft das Werkzeug aus dem Gewinde heraus; der Auslaufsatz im NC-Programm trägt X und Z.
- **Stechdrehen schruppen**: „Durchgangsüberlappung“ in Prozent der Plattenbreite, „Rückzugsabstand“ beim Entspanen und „Eilgangrückzug zulassen“.
- **Parallel, „Steile Bereiche bearbeiten“**: zusätzlich zu den Bahnen fährt der Fräser quer dazu nur die Stücke, die steiler als der eingestellte Winkel ansteigen – dort, wo die Hauptbahnen grobe Stufen lassen.
- **Übersetzung Chinesisch**: „Links“ und „Rechts“ bei der seitlichen Kompensation hießen wie der Drehsinn eines Gewindes; Gewinde und Spirale haben jetzt eigene Bezeichnungen („Rechtsgewinde“, „Rechtsgängig“).
- **Rust-Kern**: Fasen und Verrundungen prüfen jeden Schnitt am abgetragenen Volumen und wiederholen ihn, wenn der Körper unverändert zurückkam.
- **Planfräsen**: Ein- und Ausfahrt mit vertikalem Radius – das Werkzeug kommt auf einem Viertelkreis auf die Bahn herunter und verlässt sie ebenso.

## v1.0.0-rc.69 – 2026-12-19

### Fertigung
- **2D-Adaptiv und Adaptives Schruppen, gerade Bahnen**: Die Bahnen liefen in leichten Wellen, auch entlang gerader Kanten – das belastet den Fräser ungleichmäßig. Jetzt ist jede Bahn die genaue Linie, auf der der Fräser die eingestellte Breite von der Materialfront abnimmt: entlang einer geraden Kante eine gerade Linie (ein Satz im NC-Programm), um eine Ecke ein Bogen, vom Eintauchkreis aus runde Ringe. Die Bahnen liegen genau um die radiale Zustellung auseinander. Krümel an Wänden und in Ecken werden nicht mehr in kleinen Schritten angefahren, wenn sie die Bahn entlang der Kontur ohnehin mitnimmt.
- **Adaptives Schruppen, nur wo Rohteil steht**: Wo das Rohteil am Bauteil endet (kein Aufmaß an der Seite), wird nichts mehr bearbeitet. Die Bahn entlang der Kontur läuft nur noch an den Stellen, an denen zu Beginn der Ebene Material unter dem Fräser lag, und der Umlauf in der Luft außen um das Rohteil entfällt.

## v1.0.0-rc.68 – 2026-12-16

### Erklärungen mit Bildern im ganzen Programm

- **Jede Feldzeile kann ihre Erklärung zeigen**: Bisher hatten nur ein Teil der Felder in Operationen, Setup, Gelenken und Features eine Erklärung mit zwei Bildern. Jetzt sind es rund 800 Erklärungen: alle Reiter der Operationen (Fräsen, Drehen, Bohren, Antasten), das Setup, die Konstruktions-Features samt Name und „Unterdrückt“, Netz- und Flächenschritte, Skizzenbefehle, Zeichnung, Schneidprogramm, Maschinen- und Postprozessor-Einstellungen, Normteile, Bild nachzeichnen, Szene und Anzeige. Der Mauszeiger auf der Beschriftung zeigt den Text und zwei Bilder, die den Unterschied der Einstellung zeigen.

### Konstruktion
- **Blech, Erklärungen mit Bildern**: Alle Felder der Blech-Eigenschaften (Blechregel, Biegeberechnung, K-Faktor, Laschenmaß, Ecke, Eckfreistellung, Schlitze, jede Zeile der Laschen mit Abstand, Seitenlaschen, Biegeradius, Lasche an Lasche, Saum und Zungen) und der Dialoge Eckabschluss, Durch Biegung verbinden, Auftrennung, Neue Blechregel, In Blech umwandeln, Mantel, Übergang und Schachteln sowie Perforieren und Pfadflansch zeigen beim Verweilen eine Erklärung mit zwei Bildern – 56 neue Erklärungen.

### Fertigung
- **Simulation läuft flüssig**: Je Bild werden nur noch die Zeilen des Rohteils neu geschrieben, die der Fräser gerade berührt hat, und die Flächennormalen werden nicht mehr für das ganze Rohteil neu berechnet. Am Beispielteil bei 60-fachem Tempo: vorher rund 60 ms je Bild, jetzt rund 4 ms. Bei sehr hohem Tempo bleibt das Bild flüssig; die Simulation läuft dann etwas langsamer, statt zu stocken.
- **Einstellungen der Operationen merken**: Eine neue Operation beginnt mit den Einstellungen, die bei dieser Art zuletzt verwendet wurden (Zustellungen, Aufmaße, Durchgänge, Verbindungen – nicht Name, Werkzeug, Geometrie und Höhen). Im Kontextmenü der Operation: „Als Standard speichern“ legt die Einstellungen dieser Operation als festen Standard ihrer Art ab, „Standard zurücksetzen“ stellt die Vorgaben wieder her, „Letzte Einstellungen merken“ schaltet das Merken aus oder ein. Gilt für alle Dokumente.
- **2D-Kontur, Richtungspfeil**: Auf jeder gewählten Kontur zeigt ein Pfeil die Fahrtrichtung des Fräsers – abhängig von Gleichlauf oder Gegenlauf und von innen oder außen; bei offenen Ketten entlang der Kette.
- **2D-Kontur, „Offene Kette“**: Mehrere offene Ketten lassen sich nacheinander wählen – eine Kante, die die gerade gewählte Kette nicht berührt, beginnt eine neue Kette (bisher kam sie in dieselbe Kette).

### NC-Programm und Postprozessor
- **Postprozessor-Editor**: „Kreisbögen ausgeben“ wirkt jetzt – ausgeschaltet schreibt ein eigener Postprozessor alle Bögen als kurze Geraden. Die Felder „Kühlmittel je Operation“ und „Bohrzyklen verwenden“ sind entfernt, sie hatten keine Wirkung; Bohrzyklen schaltet man wie bisher am NC-Programm.
- **Heidenhain, „Werkzeugwechsel: Z freifahren“ mit M140 MB MAX**: Vor dem Werkzeugwechsel und am Programmende fährt das Werkzeug nicht mehr erst auf die Sicherheitshöhe und dann mit M140 hoch – der Rückzug ist nur noch `M140 MB MAX` (mit M5).

## v1.0.0-rc.67 – 2026-12-16

### Fertigung
- **Drehen, adaptives Schruppen**: Längsschruppen hat die Strategie „Adaptives Schruppen“ – jeder Schnitt rollt auf einem Bogen in das Material und wieder heraus, mit „Beide Richtungen“ abwechselnd zum Futter hin und zurück (für runde Schneidplatten). In einer Richtung taucht das Werkzeug nur so steil ein, wie es die Schneide zulässt. Der Bogenradius ist einstellbar; ausgegeben wird die Bahn, kein Steuerungszyklus.
- **Geodätische Linie**: „Spirale“ (geschlossene Bahnen werden zu einer durchgehenden Bahn verbunden, ohne Abheben zwischen den Bahnen), „Nach Bereich sortieren“ (aus: Bahn für Bahn nach Abstand von der Leitkurve) und „Schnitte an Begrenzungen“ (eine zusätzliche Bahn am Rand des Bearbeitungsbereichs), „Spitzen an Schnittpunkten entfernen“ (eine Bahn entlang der Grate, an denen Bahnen von zwei Seiten zusammentreffen) und „Minimaler Schneidradius“ für geschlossene Bahnen.
- **Flach, Art „Versatz“**: „Schlichtdurchgang“ – die Ringe halten eine Schlichtzugabe vom Umriss, der Umriss wird am Ende in einem Durchgang gefräst.
- **Nut**: „Rückzugsabstand“ – vor dem Abheben fährt das Werkzeug auf der Mittellinie um dieses Maß zurück und hebt nicht am Nutende ab.
- **2D-Adaptiv und 2D-Tasche, gewählte Fläche mit offenen Kanten**: Der Fräser läuft nur noch auf der freien Seite über die offene Kante hinaus. Bei einer schmalen Fläche (schmaler als der Fräser, etwa eine Abflachung an einem Rundteil) griff der Auslaufbereich über die Wand hinweg, und dahinter wurde bis in eine Bohrung in der Mitte gefräst.

## v1.0.0-rc.66 – 2026-12-15

### NC-Programm und Postprozessor
- **NC-Programm im Dokument**: Das Fenster heißt jetzt „NC-Programm: Name“. „Neues NC-Programm …“ im Browser legt ein NC-Programm im Dokument an: Mit **OK** werden die Einstellungen gespeichert, ohne die Datei zu schreiben; „Postprozessor“ schreibt das Programm. Der Knopf „NC-Programm“ in der Werkzeugleiste schreibt das Programm wie bisher und speichert es nur mit dem Haken „NC-Programm erstellen“ im Dokument. Das gespeicherte NC-Programm hat einen eigenen Namen (Vorgabe „NC-Programm1“, „NC-Programm2“ …), getrennt von Name/Nummer des Programms.
- **NC-Programme im Browser**: Rechtsklick bietet Bearbeiten, Vergleichen und bearbeiten (zeigt das Programm im NC-Programm-Fenster, ohne eine Datei zu schreiben), Simulieren, Postprozess (schreibt sofort mit den gespeicherten Einstellungen), Einrichteblatt, Bearbeitungszeit, Duplizieren und Löschen. Ein NC-Programm ohne Operation trägt ein Warnzeichen.
- **Postprozessor-Eigenschaften**: Zu Beginn ist nur die erste Gruppe aufgeklappt. Über das Menü ⋮ lassen sich alle Werte auf die Vorgaben des Postprozessors zurücksetzen.
- **Gruppe „Integriert“** mit neuen Eigenschaften: Helixbewegungen zulassen, Schnellvorschub-Zuordnung (Eilgänge als Bewegung mit einem Schnellvorschub – immer, bei mehr als einer Achse, oder bei axial und radial zugleich), Schnellvorschub, maximaler und minimaler Zirkularradius, minimale Sehnenlänge. Bögen außerhalb der Grenzen werden als Geraden ausgegeben.
- **Reiter „Operationen“**: Rechts steht die Ausgabe als Tabelle mit Operation, Setup, Nullpunkt und Werkzeug.
- **Postprozessor-Bibliothek zum Auswählen**: Der Eintrag „Aus Bibliothek wählen …“ in der Postprozessor-Liste öffnet ein Fenster mit Suche, Ablage (Dokument, eigene Bibliothek, mitgeliefert), Tabelle, Filter nach Fräsen/Drehen und Informationen zum gewählten Postprozessor.
- **Heidenhain: Freifahren beim Werkzeugwechsel** (iTNC 530, TNC 640): neue Eigenschaften unter „Sicherer Rückzug und Referenzposition“ – Z freifahren mit M140 MB MAX oder auf eine feste Z-Höhe (vor dem ersten TOOL CALL immer die feste Höhe), danach X oder Y auf eine Position wegfahren, und TOOL CALL 0 am Programmende. Das Freifahren steht vor und nach jedem TOOL CALL und am Programmende, ohne M91.
- **Import von Heidenhain-.cps-Dateien**: Die Einstellungen der Datei (Werkzeug vorwählen, optionaler Halt, sicherer Rückzug, M140, Schwenkrichtung, Satznummern, Bogengrenzen, eigenes Freifahren beim Werkzeugwechsel …) werden die Vorgaben des importierten Postprozessors. Die Programmlogik der Datei wird weiterhin nicht ausgeführt.
- M140 ersetzt jetzt auch den Rückzug nach dem TOOL CALL (Satz mit M3), wenn „M140 verwenden“ eingeschaltet ist.
- **Externer NC-Editor** (Desktop-App): Unter Einstellungen → Fertigung → NC-Editor lässt sich wählen, dass „NC-Datei im Editor öffnen“ das Programm in einem externen NC-Editor öffnet, z. B. CIMCO Edit. Ohne eingetragenes Programm wird ein installiertes CIMCO Edit gesucht, sonst öffnet das Programm, das das System für die Datei verwendet. Im NC-Programm-Fenster gibt es dafür den Knopf „Externer Editor“. Warnungen des Postprozessors zeigt weiterhin das NC-Programm-Fenster.

### Fertigung
- **Geodätische Linie**: „Querzustellungsrichtung umkehren“ – die Bahnen werden von der fernen Seite zur Leitkurve gezählt und in dieser Reihenfolge gefahren; mit begrenzter Anzahl bleiben die Bahnen der fernen Seite.

## v1.0.0-rc.65 – 2026-12-14

- **NC-Programm, lange Programme:** Bei sehr langen Programmen (das Frästestteil hat rund 396 000 Zeilen) fror die App nach „Postprozessor“ ein und das Fenster wurde leer, weil das NC-Fenster für jede Zeile ein eigenes Element anlegte. Jetzt werden nur die sichtbaren Zeilen aufgebaut; das Fenster öffnet auch bei solchen Programmen in wenigen Sekunden, Blättern, Suchen, Schieberegler und markierte Problemzeilen arbeiten wie bisher.

## v1.0.0-rc.64 – 2026-12-13

- **Flach, „Spirale“:** Bei der Bahnart „Versatz“ lassen sich die Ringe eines Bereichs zu einer durchgehenden Spiralbahn verbinden – einmal um den Umriss, dann wandert jede Umdrehung zum nächsten Ring nach innen, der innerste Ring wird zum Schluss einmal ganz gefahren. Teilt sich ein Bereich nach innen, bekommt jeder Teil seine eigene Spirale.
- **Werkzeugleiste:** Die Gruppenüberschriften (Skizze, Erstellen, Ändern …) sind wieder ganz zu sehen, auch wenn unter der Leiste der Rollbalken steht.
- **Bilder an den Skizzenwerkzeugen:** Die 39 Werkzeuge der Skizze (Linie, Rechteck, Kreise, Bögen, Splines, Langlöcher, Muster, Projizieren, Stutzen, Versatz …), die zwölf Abhängigkeiten und die Bemaßung zeigen im Hinweis ein Bild: was gezeichnet wird, welche Punkte anzuklicken sind und was vorher da war.
- **Erklärungen für gemeinsame Felder:** Felder, die viele Features haben – X, Y, Z, Richtung, Symmetrisch, Drehung, Versatz, Skizze, Fläche(n), Körper, Ebene, Pfad, Größe, Breite, Sichtbar, Geschlossen –, sind jetzt überall erklärt, die meisten mit Bild. In der Fertigung kam „Fräsrichtung“ (Gleichlauf/Gegenlauf) dazu.
- **Erklärungen mit Bildern für Gelenke und Skizze:** Art, Achse, Umkehren, Abstand, Winkel, Grenzen, Kontakt und „Folgt Gelenk“ im Gelenk-Dialog, dazu Skizzenraster, Fangen, Schnitt und Ansehen in der Skizze.
- **Aktualisierung der Update-Bibliothek:** electron-updater 6.8.11 (behebt die Sicherheitsmeldung GHSA-p2f4-r6v6-j797 in builder-util-runtime; WerkFab sendet beim Update keine Zugangsdaten und war davon nicht betroffen).

## v1.0.0-rc.63 – 2026-12-13

- **Gesamttestteil:** neues Beispiel (Datei → „Beispiel: Gesamttestteil“, auch in der Befehlssuche), das alles in einem Projekt enthält: jeden der 73 Konstruktionsschritte (dazu alle 9 Zahnradarten, Flächen verschieben, Punktwolke, STEP-Import, Ansichtsbereich und Aufkleber), eine Skizze mit jedem Element, jeder Abhängigkeit und jeder Bemaßungsart, eine Baugruppe mit allen 6 Gelenken und allen 5 Bewegungsverknüpfungen, Netze mit allen 17 Netzschritten, Erscheinungsbilder und alle Texturen, Anmerkungen, Kommentar, Konfigurationen, benannte Ansicht und Zeichnung – und vier Setups mit allen 55 Operationen: Fräsen (38), 5 Achsen (12), Drehen mit angetriebenen Werkzeugen (18) und 4. Achse (5). Ein neuer Test prüft, dass nichts fehlt; kommt eine Funktion hinzu, die nicht im Teil steckt, schlägt er fehl.
- **Drehen, Innenbearbeitung:** Innen-Einstich und Innengewinde meldeten „Innenwerkzeug passt nicht in die Bohrung Ø0“, wenn eine Messhöhe genau auf einer ebenen Schulter in der Bohrung lag (das hing von der Höhenlage des Teils ab). Die Bohrung wird dort jetzt knapp darüber und darunter gemessen.
- **Mehr Erklärungen mit Bildern:** weitere 42 Einstellungen haben eine Erklärung mit zwei Bildern – Quader, Zylinder, Kugel, Gewindebohrung, Fase (Art, Winkel), Rechteck- und Kreis-Muster, Spiegeln mit Versatz, Rippe, Gewinde (Länge, Steigung), Feder, Rohr, Ebene unter Winkel, Blech (Spalt), Skalieren, Verschieben, Kombinieren, Netz (Aushöhlen, Löcher schließen), Fläche versetzen und in der Fertigung Haltestege, Tiefenschnitte, Stufen beim Bohren, Überlappung, Hohlkehle und Reihenfolge der Schnitte.
- **Symbole überarbeitet:** Die Körper in den Symbolen sehen jetzt aus wie bearbeiteter Stahl – jede Fläche von hell nach dunkel schattiert, mit feiner dunkler Kante. Die Akzentfarbe bleibt dem vorbehalten, was das Werkzeug tut (neue Geometrie, Richtung). Die Symbole der Werkzeugleiste sind größer (30 statt 24 Pixel). Unter Einstellungen → Aussehen → „Farbe der Symbole“ ist „Stahl“ die neue Voreinstellung; „Akzentfarbe“ bringt das bisherige Aussehen zurück.

## v1.0.0-rc.62 – 2026-12-12

- **2D-Adaptiv, Flächen mit offenen Kanten:** Bei einer gewählten Fläche (Auswahlarten „Flächenkonturen“ und „Taschen“) gelten Kanten, neben denen keine Wand steht, als offen. Der Fräser fährt über diese Kanten hinaus und kommt von dort herein, statt in der Fläche einzutauchen; Wände und alles, was vom Teil höher steht, behalten ihren Abstand. Eine Tasche, die zu einer Seite offen ist, wird damit bis an die offene Kante sauber geräumt, eine frei liegende Fläche ganz überfahren.
- **2D-Tasche, Flächen mit offenen Kanten:** Die 2D-Tasche nimmt dieselbe Auswahl: Ihre Bahnen laufen über die offenen Kanten der gewählten Fläche hinaus, die Wände bleiben stehen. Ein Steuerungszyklus wird für solche Flächen nicht ausgegeben, nur die Bahn.
- **Adaptives 3D-Schruppen:** Eine neu angelegte Operation geht vom Material aus, das die Operationen davor übrig gelassen haben („Rohteil definieren nach: Vorherige Operationen“); ohne Operation davor ist das das Rohteil des Setups. Bestehende Operationen bleiben, wie sie sind.
- **3D-Schlichtstrategien, Richtung:** Bei HSC-Kontur, Spirale, Radial, Morph-Spirale, Projizieren, Hohlkehle, Flach und den Leitkurven-Strategien gibt es die Einstellung „Richtung“: „Beide Richtungen“ (die Bahnen wechseln sich ab, wie bisher) oder „Eine Richtung“ (alle Bahnen laufen gleich herum, dazwischen hebt der Fräser ab).
- **Flach:** Eine neu angelegte Operation fährt Bahnen, die dem Umriss folgen („Versatz“), statt paralleler Bahnen. Neu sind „Tiefenschnitte“: Die flachen Bereiche werden in mehreren Schnitten abgetragen, die oberen zuerst (größte Tiefenzustellung und Anzahl einstellbar).
- **Bohrfräsen:** „Rampenwinkel verwenden“ – die Schraubenlinie läuft unter einem Winkel abwärts (Vorgabe 2°), die Steigung ergibt sich aus dem Kreis. Bei einer neu angelegten Operation ist das eingeschaltet; bestehende behalten ihre Steigung je Umdrehung.
- **Projektion und Nut:** „Durchgänge wiederholen“ bzw. „Schlichtdurchgang wiederholen“ fährt die letzte Tiefe noch einmal ohne Zustellung.
- **Projektion:** „Axialer Versatz“ hebt oder senkt die ganze Bahn gegenüber der Kurve.
- **Nut:** „Tangentiale Verlängerung“ lässt Nuten entlang einer Linie an beiden Enden um ein Maß weiterlaufen.
- **Simulation:** Das Rohteil wird mit doppelt so feinem Raster und scharf schattiert gezeigt – Wände, Stufen und stehen gebliebene Reste sind klar zu erkennen. Der Vergleich mit dem Fertigteil (grün = auf Maß, blau = Rest, rot = zu tief) ist beim Öffnen eingeschaltet; wer ihn abschaltet, behält das.
- **Planfräsen:** Mit Gleichlauf oder Gegenlauf gibt es „Reihenfolge für kürzere Verbindungen“: Die Bahnen wechseln zwischen den beiden Seiten und laufen zur Mitte hin, der Rückweg im Eilgang wird kürzer.
- **Erklärungen mit Bildern an den Einstellungen:** Wer in einer Operation mit der Maus auf dem Namen einer Einstellung stehen bleibt (gepunktet unterstrichen), bekommt eine Erklärung mit zwei Bildern nebeneinander – ohne und mit der Einstellung. In der Fertigung für 24 Einstellungen (darunter Aufmaß, Bahnabstand, Bahnwinkel, Tiefenschnitte, Haltestege, Eckenfreistich), im Setup (Rohteilversatz, Sicherheits- und Rückzugshöhe) und in der Konstruktion für über 40 Einstellungen von Extrusion, Rotation, Verrundung, Fase, Schale, Bohrung, Muster, Spiegeln, Formschräge, Gewinde, Feder, Rohr, Torus, Prägen, Rippe, Blech, Aufdicken, Versatzfläche, Versatzebene, Kombinieren, Verschieben, Skalieren, Erhebung und Neu vernetzen.
- **Flach, „Offene Taschen optimieren“:** Flächen mit einer Wand auf der einen und offener Kante auf der anderen Seite bekommen Bahnen, die der Wand folgen und über die offenen Kanten hinauslaufen; der Fräser kommt von außen herein. Bei einer neu angelegten Operation eingeschaltet.
- **Leitkurven-Blend:** „Einfahrdurchgänge“ und „Ausfahrdurchgänge“ – zusätzliche Bahnen vor der ersten und nach der zweiten Leitkurve, auf Wunsch mit einer ersten Höhe, von der aus sie sich schrittweise dem Modell nähern.
- **Horizontal:** „Minimaler Schneidradius“ – die Bahnen biegen in Innenecken nicht enger als dieser Radius ab.
- **Hohlkehle:** Mit zusätzlichen Bahnen je Seite lässt sich die Reihenfolge wählen: von außen nach innen (wie bisher) oder von innen nach außen.

## v1.0.0-rc.61 – 2026-12-09

- **Ablage nach Kunde, Projekt und Teilenummer:** Jedes Design kann einen Kunden, ein Projekt und eine Teilenummer tragen. Eingetragen wird das im Browser unter dem Dateinamen (Eintrag „Ablage“, auch per Rechtsklick) oder im Datenpanel; dort lässt sich auch der Speicherort wählen (im Programm oder ein Ordner). Bereits verwendete Kunden und Projekte werden zur Auswahl angeboten.
- **Suchen und Filtern im Datenpanel:** Die Suche findet Designs nach Name, Kunde, Projekt und Teilenummer (mehrere Wörter grenzen ein); dazu gibt es eine Auswahl nach Kunde und Projekt.
- **Ordner als Speicherort:** Die Dateien liegen in Unterordnern Kunde/Projekt, die Teilenummer steht vorn im Dateinamen – so sind sie auch im Dateimanager zu finden. Ändert sich die Ablage, zieht die Datei um; leere Ordner werden entfernt. Dateien, die von außen in diese Unterordner gelegt werden, übernehmen Kunde und Projekt aus den Ordnernamen.

- **2D-Adaptiv, offene Tasche:** Mit der Auswahlart „Offene Kette“ wird eine offene Kontur als Wand des Teils genommen: Das Rohteil auf ihrer freien Seite wird weggeräumt, der Fräser kommt von außerhalb des Rohteils. Welche Seite frei ist, erkennt das Programm am Modell (dort steht das Teil tiefer); gewählt werden kann die Kante am Fuß oder oben an der Wand, gefräst wird bis auf den Boden daneben. Was vom Teil auf der freien Seite höher steht, bleibt stehen. Über die Enden hinaus gilt die Kontur als gerade verlängert.

## v1.0.0-rc.60 – 2026-12-09

- **Körper teilen mit Schneidkörper:** Der zu teilende Körper und der Schneidkörper werden im Modell angeklickt (oder in der Liste gewählt). Was im Schneidkörper liegt, wird ein eigener Körper; der Schneidkörper kann bleiben oder entfallen. Das Teilen an einer Ebene gibt es weiterhin.
- **2D-Adaptiv, gewählte Flächen:** Eine angeklickte Fläche wird jetzt selbst bearbeitet – innerhalb ihres Umrisses, bis auf ihre Höhe; Öffnungen in der Fläche bleiben ausgespart. Bisher wurde bei Flächen mit freiem Rand außen herum geräumt. Das Räumen um einen Zapfen oder ein Teil von außen gibt es weiter über die Kante (Geschlossene Kette), die Silhouette oder die Rohteilkonturen.
- **Bilder in den Hinweisen der Fertigung:** Wer mit der Maus auf einer Fräs- oder Drehoperation in der Werkzeugleiste stehen bleibt, sieht über der Erklärung ein kleines Bild: Teil, Bahn und Werkzeug der Operation. Bei den 5-Achs-Operationen steht das Werkzeug schräg. Abschaltbar mit den Hinweisen in den Einstellungen.
- **Messen, Esc in zwei Stufen:** Das erste Esc verwirft die laufende Messung und beginnt eine neue, das zweite beendet das Messen.

## v1.0.0-rc.59 – 2026-12-07

- **Netz, Direktbearbeitung:** In der Ansicht „Flächengruppen“ lassen sich Gruppen anklicken (Strg/Umschalt: mehrere) und dann verschieben (entlang der Flächennormale oder um ΔX, ΔY, ΔZ) oder löschen – jeweils als Schritt in der Zeitachse. „Kombinieren“ fasst gewählte Gruppen zu einer zusammen.
- **Silhouette teilen:** teilt einen Körper quer zu einer Blickrichtung dort, wo eine ebene Trennung möglich ist (alle Flächen, die in Blickrichtung schauen, auf einer Seite). Der Dialog zeigt je Achse, ob und in welchem Bereich das eben geht; ist die Silhouette nicht eben, wird das gemeldet.
- **Geometrische Anordnung:** neue Musterart – die Kopien füllen die geschlossenen Umrisse einer Skizze, versetzt (Waben), im Raster oder in Ringen um das Original, mit Abstand, Rand und Drehung der Reihen.
- **Skizze, Krümmungsstetig verbinden:** verbindet zwei offene Enden so, dass Richtung und Krümmung weiterlaufen (an einer Linie gerade, an einem Bogen mit dessen Radius). Gilt beim Anlegen; eine bleibende Krümmungs-Abhängigkeit ist es nicht.
- **Isoparametrische Kurve:** eine Fläche anklicken – die Kurve entlang einer ihrer beiden Laufrichtungen (oder beide) durch die angeklickte Stelle wird als 3D-Spline angelegt.
- **Blech, Durch Biegung verbinden:** eine scharfe Kante zwischen zwei Blechwänden anklicken – innen entsteht der Biegeradius, außen Radius plus Blechdicke.
- **Blech, Eckabschluss:** die Ecken zwischen zwei Laschen (offen oder auf Gehrung geschlossen, Spalt, Eckfreistellung) in einem eigenen Dialog.
- **Rendern, Textur:** Oberflächenmuster (Holzmaserung, gebürstet, Kohlefaser, Rändel, Karo, Körnung) mit Kachelgröße, Drehung und Versatz je Körper. Holz, MDF und Beton haben jetzt ein Muster; neu sind „Kohlefaser“, „Aluminium gebürstet“ und „Stahl gerändelt“.

## v1.0.0-rc.58 – 2026-12-07

- **Taschenauswahl ohne Auswahlart („Automatisch“):** Nach „Auswählen“ genügt ein Klick im Modell – eine Kante wählt ihre geschlossene Kette, ein Taschenboden die Tasche, jede andere ebene Fläche ihre Umrisse. Die bisherigen Auswahlarten bleiben in der Liste. Gilt für 2D-Adaptiv, 2D-Kontur und die Begrenzungsauswahl der 3D-Strategien.
- **2D-Adaptiv räumt Zapfen und Außenkonturen von außen:** Ein Umriss mit dem Material innen (ein Zapfen, die Oberseite oder die Silhouette des Teils) wird vom Rand des Rohteils her freigeräumt, bis zum Fuß des Zapfens bzw. zur Modellunterkante; ein Umriss mit Wänden ringsum bleibt eine Tasche und wird innen geräumt. Die Oberkante einer Tasche als Kette gewählt räumt jetzt bis zum Taschenboden. Erkannt wird das auch an verrundeten und gefasten Kanten.
- **Eigene Liste „Rohteilkonturen“ bei 2D-Adaptiv:** Neben der Taschenauswahl eine zweite Auswahl im Modell – diese Umrisse gelten für die Operation als Rand des Rohteils. Ohne Auswahl gilt der Umriss des Rohteils. Der Haken „Rohteilkontur“ bleibt nur für Skizzenprofile.
- **Leiste unter der Auswahlliste:** Statt der Zeile „Auswahlart“ sitzen unter der Liste Schnellknöpfe für die üblichen Arten (Taschen, Geschlossene Kette, Flächenkonturen), die Liste aller Arten sowie ↑, ↓, ✕ und ⚙ für den angeklickten Eintrag. Der Knopf „Auswählen“ zeigt die Anzahl der gewählten Einträge. „Rohteilkonturen“ ist ein Schalter, der seine eigene Liste aufklappt.
- **Manuelle NC: zwölf weitere Arten** – Alarm, Programm aufrufen (Heidenhain CALL PGM, Sinumerik mit Namen, sonst M98 P), Werkzeugwechsel erzwingen sowie Maschinenfunktionen mit eigenem Code der Maschine: Werkzeugbruchkontrolle, Werkzeug vermessen, Späneförderer ein/aus, Tür öffnen/schließen, Bauteil reinigen, Kalibrieren, Aktion der Maschine. Der Code wird unverändert ausgegeben, die Funktion steht als Kommentar davor.
- **Setup, Rohteilversatz:** Bei der relativen Quadergröße und beim Quader um einen Körper wählbar – „Kein zusätzliches Rohteil“, „Seitlich und oben/unten“ (wie bisher) oder „An allen Seiten gleich“ mit einem einzigen Maß.
- **Bahnmuster erweitert:** Lineare Muster können den Abstand als Gesamtstrecke von der ersten bis zur letzten Kopie nehmen und Kopien nach beiden Seiten setzen. Neue Art „An Punkten“: je Zeile ein Versatz X Y, dort wird die Bahn wiederholt.
- **Antasten als Maßprüfung:** Die Antast-Operation hat die Verwendung „Maß prüfen (Toleranz)“ mit oberer und unterer Toleranz. Der Nullpunkt bleibt unverändert; Heidenhain bekommt die Messzyklen 421 bis 424 und 427 mit Größt- und Kleinstmaß, Messprotokoll und wahlweise Programmhalt, Renishaw (Fanuc) das Sollmaß in der Mitte des Toleranzfelds mit H. Die Zyklen stehen als eigene Vorlagen im Postprozessor.
- **Drehen: Federschnitte beim Konturschlichten** – dieselbe Kontur bis zu zehnmal ohne Zustellung.
- **Manuelle NC für Drehmaschinen:** Stangenvorschub, Teilefänger vor/zurück, Gegenspindel: Teil übernehmen / zurückfahren – als Maschinenfunktionen mit dem Code der Maschine.
- **Konstruieren: drei weitere Bezugselemente** – „Achse durch Kante“ (eine gerade Kante anklicken), „Achse lotrecht zur Fläche“ (durch die angeklickte Stelle) und „Ebene durch zwei Kanten“ (zwei gerade Kanten, die in einer Ebene liegen).
- **Skizze: vier weitere Werkzeuge** – „Kreis an zwei Linien“ (zwei gerade Linien anklicken, der dritte Klick legt Lage und Größe fest), „Kreis an drei Linien“ (berührt alle drei), „Mittelpunkt-Langloch“ (Mitte, ein Ende, Breite) und „Gesamtlänge-Langloch“ (beide äußeren Enden, Breite). Die Kreise werden an der Stelle erzeugt; eine Tangential-Abhängigkeit wird nicht automatisch gesetzt.
- **Skizze, weitere Werkzeuge:** Konische Kurve (zwei Enden und Spitze), Kontrollpunkt-Spline (Kurve über Steuerpunkte, Abschluss mit Enter), Langloch am Bogen (Mitte, Anfang, Ende, Breite), Verschmelzungskurve (zwei offene Enden glatt verbinden) und Auftrennen (eine offene Linie an der angeklickten Stelle in zwei Stücke teilen; die Stücke bleiben verbunden).
- **Konstruieren, weitere Bezugselemente:** Ebene an Fläche im Punkt, Ebene entlang Pfad (quer zu einer Kante, Lage in Prozent), Punkt an zwei Kanten, an drei Ebenen, in Kreismitte, an Kante und Ebene und entlang Pfad. „Koordinatensystem an Fläche“ setzt mit einem Klick Ursprungspunkt, drei Achsen und eine Ebene.
- **Prüfen:** Umgebungsspiegelung (der Körper spiegelt ein Studio; verzogene Spiegelbilder zeigen Beulen und Knicke) und Mindestradius-Analyse (färbt, wo die Fläche enger gekrümmt ist als ein eingegebener Radius). „Gleiche Körper“ findet Körper mit gleichem Volumen und gleichen Außenmaßen.
- **Blech:** Blechabrundung und Blechfase wählen alle Ecken des Blechs (Kanten in Dickenrichtung, an denen der Umriss abknickt) auf einmal für Verrundung oder Fase.
- **Fertigung:** Ein Bahnmuster lässt sich mit einem Klick auf alle Operationen des Setups übertragen. Das Einrichteblatt bekommt einen Prüfbericht für die Maßprüfungen mit dem Taster: Sollmaß, Toleranz, Kleinst- und Größtmaß und Platz für das Istmaß.
- **Vereinfachen:** „Durch Quader ersetzen“ macht aus dem gewählten Körper den Quader seiner Außenmaße; der ursprüngliche Körper bleibt in der Zeitachse.
- **Explosionsansicht als Video:** „Video aufnehmen“ fährt die Teile einmal auseinander und wieder zusammen und speichert das als WebM-Datei.
- **Anmerkungen am Modell:** „Bohrungsinfo“ setzt Durchmesser und Länge einer Bohrung oder eines Zapfens als Anmerkung an die angeklickte Stelle, „Anmerkung“ einen freien Text. Die Anmerkungen werden mit dem Design gespeichert.
- **Vereinfachen, Bohrungen entfernen:** schließt alle runden Bohrungen bis zu einem Durchmesser, auch Senkungen und Sacklöcher – als Schritt „Fläche löschen“ je Körper.
- **Schneidprogramm, Schnittmodus:** Schnell, mittlere oder hohe Qualität (voller, 80 % oder 60 % Vorschub) für Laser, Plasma und Wasserstrahl; kleine Konturen bis zu einem Umfang können mit eigenem, kleinerem Vorschub laufen.
- **Prüfen, Festigkeit:** eine Fläche festhalten, eine belasten – Spannung (farbig), Verformung und Sicherheit gegen die Streckgrenze. Der Körper wird dazu mit Würfeln gefüllt und linear-elastisch gerechnet: eine grobe Abschätzung, kein Festigkeitsnachweis.
- **Prüfen, Formoptimierung:** zeigt für eine Last, welches Material gebraucht wird und was wegfallen kann (Anteil einstellbar); der Vorschlag lässt sich als Netz übernehmen.
- **Blech, Auftrennung:** ein schmaler Schlitz zwischen zwei Punkten einer ebenen Fläche durch das Blech – als Skizze mit Extrusion, in der Zeitachse änderbar.
- **Netz, Flächengruppen:** erkennt zusammenhängende Flächen eines Netzes ohne Knick (ebene Seiten, Bohrungswände, Rundungen) ab einem einstellbaren Knickwinkel und zeigt sie farbig.

## v1.0.0-rc.57 – 2026-12-07

- **2D-Adaptiv: Taschenauswahl mit Auswahlarten** – wie bei der 2D-Kontur: Geschlossene Kette, Flächenkonturen, Taschen, Taschenerkennung und Silhouette (mit Rohteilkontur: geräumt wird um das Teil herum) oder Skizzenprofile.
- **3D-Strategien: Begrenzungsauswahl mit Auswahlarten** – die Bearbeitungsbegrenzung „Auswahl“ nimmt Ketten, Flächenkonturen, Taschen, erkannte Taschen oder die Silhouette; so räumt etwa das adaptive 3D-Schruppen nur die angeklickten Taschen.

## v1.0.0-rc.56 – 2026-12-07

- **2D-Kontur: Konturauswahl mit Auswahlarten:** Im Reiter Geometrie steht jetzt „Auswahlart“ mit Geschlossene Kette, Offene Kette, Flächenkonturen, Taschen, Taschenerkennung, Silhouette und Skizzenprofile. Jede Auswahl steht als Eintrag in der Liste, lässt sich umkehren, nach oben und unten schieben und entfernen; ein Klick auf den Eintrag zeigt seine Einstellungen. Was gefahren wird, ist im Modell blau hervorgehoben.
- **Offene Kette:** Kanten nacheinander anklicken – sie bilden eine offene Kontur. Der Fräser läuft links von der Kette (der grüne Punkt ist ihr Anfang), „Umkehren“ legt ihn auf die andere Seite. Dazu „Tangentiale Verlängerung“ (am Ende auch getrennt einstellbar) und „Beide Richtungen“ (jede zweite Tiefe läuft zurück, der Fräser bleibt unten). An- und Abfahrbögen, mehrere Schrupp- und Schlichtdurchgänge und die Radiuskorrektur an der Steuerung gelten auch für offene Konturen.
- **Flächenkonturen:** Umrisse ebener Flächen, mit „Gleiche Ebene“ (alle Flächen des Körpers auf derselben Höhe), Schleifen (alle, nur äußere, nur innere) und Seite (Außen beginnen, Innen beginnen, Immer außen, Immer innen).
- **Taschen und Taschenerkennung:** Ein angeklickter Taschenboden wird innen an den Wänden und außen um seine Inseln gefahren; Bohrungen im Boden zählen nicht als Insel. Die Taschenerkennung nimmt alle geschlossenen Taschen der Körper des Setups.
- **Silhouette:** Der Umriss der Körper aus Sicht des Werkzeugs – ohne gewählte Körper der des Setup-Modells.
- **Eigene Tiefe je Kontur:** Mit der Unterkante „Ausgewählte Kontur(en)“ geht jede Kontur bis zu ihrer eigenen Höhe – eine Tasche bis zum Boden, ein Außenumriss bis zur Modellunterkante – auch gemischt in einer Operation.
- **Haltestege:** Form „Rechteckig“ oder „Dreieckig“ (der Fräser steigt zur Mitte des Stegs an und fällt wieder, ohne senkrechte Stufe). Positionierung nach Anzahl, „Nach Abstand“ (ein Steg je eingestelltem Abstand entlang der Kontur) oder „Nur von Hand gesetzte“. Mit „Haltestege von Hand“ lassen sich Punkte auf der Kontur anklicken – dort bleibt zusätzlich ein Steg stehen.
- **Werkzeug ersetzen:** Neue Gruppe ÄNDERN in der Fertigung (auch im Rechtsklick-Menü einer Operation): tauscht ein Werkzeug in allen Operationen eines Setups oder des ganzen Dokuments gegen ein anderes, wahlweise mit den Schnittdaten des neuen Werkzeugs.
- **Planfräsen:** „Bearbeitungsrichtung“ (Winkel der Bahnen), „Durchgangserweiterung“ (wie weit die Bahnen über das Rohteil hinauslaufen), „Richtung“ (beide Richtungen, Gleichlauf oder Gegenlauf – dann schneidet jede Bahn in dieselbe Richtung) und „Von der anderen Seite“.
- **Gleichmäßige Tiefenzustellung:** In den Tiefenschnitten aller Operationen – alle Schnitte gleich tief statt eines kurzen letzten.
- **Materialeinfahrt:** „Rampensicherheitshöhe“ für 2D-Kontur, 2D-Tasche und 2D-Adaptiv.
- **Bevorzugte Einfahrpositionen** jetzt auch für 2D-Tasche und Gravieren / Kurve.
- **Bohren, Helix-Bohren, Gewindefräsen, Kreistasche:** „Reihenfolge umkehren“. Helix-Bohren und Kreistasche mit axialem Aufmaß; Kreistasche und 2D-Adaptiv mit wählbarer Fräsrichtung.
- **Helix-Bohren:** „Mehrere Durchgänge“ (Anzahl und Zustellung je Durchgang) und „Schlichtdurchgang wiederholen“.
- **Gewindefräsen:** „Flankendurchmesser-Versatz“ zum Einstellen der Passung und „Startwinkel“.
- **2D-Fase:** „Scharfe Ecken erzeugen“ und Glättungsfilter.
- **Bohren – neue Zyklen:** „Ausdrehen mit Verweilen (Vorschub zurück)“ (ISO: G89), „Feinbohren mit Abheben“ (ISO: G76, mit einstellbarem Abheben von der Wand) und „Durchbruch (langsamer Austritt)“ mit Strecke und Vorschub für den Austritt. Steuerungen ohne den Zyklus bekommen die ausgeschriebenen Bewegungen.
- **2D-Tasche:** „Schlichtdurchgänge“ an Wänden und Inseln (Anzahl, Schlichtzustellung, Schlichtvorschub, „Nur auf der Endtiefe“) mit eigener Ein- und Ausfahrt, „Minimaler Schneidradius“ und Glättungsfilter.
- **Gravieren / Kurve:** „Seitliche Kompensation“ (Mitte, links, rechts neben der Kurve), „Verlängerung offener Kurven“, radiales und axiales Aufmaß.
- **Gewindefräsen:** „Anzahl der Gänge“ für mehrgängige Gewinde und radiales Aufmaß.
- **Nut:** Materialeinfahrt als Rampe entlang der Mittellinie (Rampenwinkel, Rampensicherheitshöhe) statt senkrechtem Eintauchen; axiales Aufmaß.
- **Kreistasche:** „Schlichtdurchgang wiederholen“. **V-Gravur:** Glättungsfilter.
- **2D-Tasche:** Rampentyp „Helix“ mit „Helix-Rampendurchmesser“ und „Vorbohrpositionen“ (das Werkzeug taucht in vorgebohrten Löchern gerade ein).
- **Planfräsen:** „Rohteilversatz“ und „Übergangstyp“ (gerade oder glatt im Halbkreis von Bahn zu Bahn).
- **Kreistasche, Helix-Bohren, Gewindefräsen:** Ausfahrt im Bogen statt gerade zur Mitte; beim Innengewinde auch die Einfahrt. Kreistasche mit „Kompensationstyp“ (im Computer, an der Steuerung, Verschleiß), 2D-Fase mit Verschleißkorrektur.
- **V-Gravur:** Tiefenschnitte.
- **Bohren:** „Gleichen Durchmesser wählen“ nimmt alle Kreise der Skizze mit dem Durchmesser der gewählten dazu. Neue Zyklen „Gewindebohren mit Spanbruch“ (ISO: G84/G74 mit Q) und „Rückwärtssenken“ (ISO: G87).
- **Bahn stutzen:** In der Gruppe ÄNDERN, im Rechtsklick-Menü und im Reiter „Durchgänge“ jeder Fräsoperation – von der Bahn bleibt nur der Teil zwischen zwei Höhen.
- **Ordner für Operationen:** Operationen eines Setups lassen sich in Ordner legen (Rechtsklick → „In Ordner legen …“); ein Ordner lässt sich zuklappen, umbenennen, auflösen und als Ganzes aktivieren oder deaktivieren.
- **3D-Schlichtstrategien** (Parallel, Bahnabstand konstant, Spirale, Radial, Morph-Spirale, Projizieren, Hohlkehle, Leitkurven, Ecke, Flächen, Geodätisch, Flach): „Tiefenschnitte“ – die ganze Bahn mehrmals, zuerst höher. Alle 3D-Strategien mit Glättungsfilter.
- **Rotationskontur** (Gruppe MEHRACHSEN, auch als Muster „Ringe um die Achse“ der 4-Achs-Rotation): an jeder Stelle längs der Drehachse ein voller Umlauf um das Teil, auf Wunsch in beide Richtungen.
- **Kompensationstyp beim Gewindefräsen und Bohrfräsen**: an der Steuerung (Bahn auf dem Maß, G41/G42), Verschleiß oder umgekehrter Verschleiß; beim Bohrfräsen für die letzte Schraubenlinie.
- **Gravieren neben der Kurve in mehreren Durchgängen**: mit seitlicher Kompensation erst weiter weg, dann je Durchgang um die Zustellung näher, zuletzt auf Maß.
- **3D-Parallel: Aufwärts-/Abwärtsfräsen** – beides, nur aufwärts oder nur abwärts; die Bahnen werden an Hoch- und Tiefpunkten geteilt.
- **2D-Adaptiv: Vorbohrpositionen** – im vorgebohrten Loch taucht das Werkzeug gerade ein statt auf der Helix.
- **Planfräsen: Spanausdünnung** – bei schmalem Bahnabstand wird der Vorschub der Bahnen angehoben, damit die Spandicke erhalten bleibt.
- **Bohren: Tieflochbohren mit Einlippenbohrer** – langsam in die Pilotbohrung, mit vollem Vorschub auf Tiefe, unter Vorschub heraus.
- **Fertigungsmodell** (Setup): für die Fertigung lassen sich Features der Konstruktion weglassen, etwa Bohrungen, die erst später gebohrt werden. Das Setup rechnet mit einer Kopie des Modells, die Konstruktion bleibt unverändert.
- **Mehrachs-Schruppen** (Gruppe MEHRACHSEN): Schruppen in Ebenen mit geneigtem Werkzeug; die Achse folgt der Fläche, einem Punkt oder einer Linie.
- **Wälzfräsen in mehreren Durchgängen**: die Wand wird mit der Flanke in mehreren Zustellungen angefahren; dazu ein axialer Versatz über dem Boden.
- **3D-Parallel: Rundungen** – Innenecken entlang der Bahn werden mit einem Radius ausgerundet.
- **2D-Adaptiv: Rohteilkontur und Glättungsfilter** – mit „Rohteilkontur“ sind die Profile das Teil, geräumt wird bis zum Umriss des Rohteils, das Werkzeug kommt von außen.
- **Bahn stutzen: Durchgänge löschen** – einzelne Durchgänge der Bahn nach Nummer weglassen (z. B. 1-3, 7).
- **Gleichen Durchmesser wählen** gilt jetzt auch für Bohrungen, die im Modell gewählt sind.
- **Aufwärts-/Abwärtsfräsen und Rundungen** jetzt auch bei HSC-Kontur, Spirale, Radial, Morph-Spirale, Projizieren, Hohlkehle, Leitkurven, Ecke, Fluss, Flächen-Morph, Geodätisch und Flach.
- **3D-Spirale**: im Uhrzeigersinn, innere und äußere Begrenzung. **3D-Radial**: Start- und Endwinkel, innere und äußere Begrenzung.
- **3D-Parallel**: zusätzlich um 90° gedrehte Bahnen. **3D-Kontur**: Reihenfolge von unten nach oben.
- **Spitzenhöhe** statt Bahnabstand bei den 3D-Schlichtstrategien (Kugelfräser und Fräser mit Eckenradius); **Von außen nach innen** bei Spirale, Radial, HSC-Kontur und Morph-Spirale; **3D-Kontur: Flachbereiche bearbeiten**.
- **Steil und flach** mit eigenen Einstellungen je Bereich: nur steile, nur flache oder beide Bereiche; Höhenlinien nur noch dort, wo die Fläche steiler ist als der Grenzwinkel; **Überlappung** an der Grenze; Reihenfolge der Bereiche; steile Durchgänge mit Fräsrichtung und Reihenfolge von unten nach oben; flache Durchgänge parallel (mit Winkel, in einer oder beiden Richtungen) oder der Kontur folgend, mit eigener Spitzenhöhe; Reihenfolge auch **Oben zuerst**.
- **3D-Kontur und Wälzfräsen: Start- und Enderweiterung** – Durchgänge, die an der Bearbeitungsbegrenzung enden, laufen gerade weiter, so weit das Werkzeug frei ist.
- **3D-Kontur und Wälzfräsen: Führungskurven** – nur die Wände entlang der Kurven einer Skizze werden gefräst; die Start- und Enderweiterung gilt auch an den Enden der Kurve.
- **3D-Schlichten, weitere Einstellungen:** tangentiale Verlängerung offener Bahnen und kürzeste Bahn (kurze Reststücke weglassen) bei 13 Strategien; **HSC-Kontur: Anzahl der Bahnen begrenzen**; **Radial: Winkelschritt**; **3D-Kontur: nach Inseln sortieren** (eine Wand nach der anderen über alle Ebenen).
- **Hohlkehle: zusätzliche Bahnen je Seite** mit eigenem Bahnabstand; **Flach: Bahnen als Versatz** (dem Umriss folgend) statt parallel; **Horizontal: Reihenfolge von unten nach oben**; **Geodätische Linie: Anzahl der Bahnen begrenzen**.
- **3D-Kontur:** Schlichtdurchgang wiederholen, Durchgangsüberlappung (über den Start hinaus, keine Marke an der Nahtstelle) und kleinster Umlauf (kleine Bohrungen auslassen); **3D-Schlichten: Reihenfolge der Bahnen umkehren**.
- **Flächen-Manager: Bodenflächen und Deckenflächen** – das Werkzeug geht nirgends tiefer als die Bodenflächen (auch schräg oder gewölbt); beim Schruppen wird über den Deckenflächen nichts gefräst. **3D-Schruppen: Feinzustellung** (Stufen an schrägen Wänden nach jeder Ebene abnehmen).
- **3D-Kontur: scharfe Außenecken und Dünnwand-Modus**; **Hohlkehle: Übermaß für die Erkennung**; **Flach: Schlichtdurchgang am Umriss**; **Horizontal: als Spirale verbinden und Glättungsabweichung**; **Entgraten: Anzahl der Durchgänge**.
- **Öffnen nimmt alle Formate an:** neben dem eigenen Design (.ofab) auch STEP, IGES, STL, OBJ, 3MF, PLY und die Fusion-Zeitachse – die Datei kommt in ein neues Design mit ihrem Namen. „Einfügen“ bleibt für Dateien, die ins offene Design sollen.
- **Seitliche Zustellung in % und in mm:** beim Schruppen, in Taschen, beim Planfräsen und Zirkularfräsen stehen beide Felder nebeneinander; wer eines ändert, ändert das andere mit.
- **Entgraten: Kantenform** – konstante Tiefe oder konstante Breite der Fase (die Tiefe richtet sich dann nach dem Winkel der Kante). **3D-Schruppen und 3D-Tasche: kleine Bereiche ausschließen.**
- **Deckenflächen gelten jetzt bei allen 3D-Strategien**, nicht nur beim Schruppen; **Bodenflächen** gelten auch neben den gewählten Flächen (Höhe des nächstgelegenen Rands). **Horizontal: Spirale** auch bei mehreren Flächen auf einer Höhe. **Feinzustellung:** das Werkzeug fährt seitlich aus dem geräumten Bereich in die Stufe und schneidet nicht mehr in Taschen, die noch voll sind.
- **Adaptives Schruppen: Ein- und Ausfahrradius** – jeder Schnitt beginnt und endet auf einem Bogen durch den freigeräumten Bereich; mit dem vertikalen Radius hebt das Werkzeug zwischen den Schnitten leicht ab.
- Behoben: Bahnen, die auf derselben Linie zurücklaufen (Spanbruch, Hin und Her), wurden beim Ausdünnen der Punkte zu einer einzigen Bewegung zusammengezogen.
- Ältere Projekte mit gewählten Kanten und Flächen öffnen unverändert; beim ersten Ändern der Auswahl werden sie in die neue Liste übernommen.

## v1.0.0-rc.55 – 2026-12-05

- **Export als DXF genauer:** Gerade Kanten werden als Linien geschrieben, Kreise und Bögen als echte Kreise und Bögen, alles andere als feiner Linienzug. In der Ansicht werden zusammenhängende Kanten zu einer geschlossenen Kontur verbunden (Bögen als Teil der Kontur); doppelte Kanten von Ober- und Unterseite fallen weg. Eine Ansicht, die bis auf einen Viertelgrad entlang einer Hauptachse schaut, gilt als genau diese Ansicht.
- **Export als DXF: verdeckte Kanten abschaltbar:** Der Haken „Verdeckte Kanten“ gilt für Modell und Ansicht. Ohne Haken bleibt nur, was aus der jetzigen Blickrichtung zu sehen ist; mit Haken kommen die verdeckten Kanten der Ansicht gestrichelt auf die Ebene VERDECKT.
- **Startseite:** „Zuletzt verwendet“ zeigt nur noch Designs, in denen etwas ist – leere, unbenannte Designs erscheinen nicht mehr.
- **Schließen mit Nachfrage:** Beim Schließen eines Designs oder des Programms wird bei geänderten Designs gefragt, ob gespeichert werden soll (Speichern, Nicht speichern, Abbrechen). „Nicht speichern“ setzt ein gespeichertes Design auf seinen letzten Stand zurück; ein nie gespeichertes Design wird entfernt, eines ohne Änderungen (ein nur geöffnetes Beispiel) ohne Frage. Beim Bearbeiten wird weiter zwischengespeichert – nach einem Absturz ist der Arbeitsstand noch da. In der Online-Version fragt der Browser mit seiner eigenen Meldung.

## v1.0.0-rc.54 – 2026-12-05

- **Export als DXF:** Datei → „Als DXF exportieren“ (auch in der Gruppe EXPORT) schreibt das offene Design als DXF-Datei – entweder das Modell mit seinen Kanten im Raum oder die aktuelle Ansicht flach, so wie sie auf dem Bildschirm steht. Bei der Ansicht lassen sich verdeckte Kanten mit ausgeben (gestrichelt, auf der Ebene VERDECKT). Welche Körper in die Datei kommen, wird im Dialog angehakt; vorher markierte Körper sind schon angehakt. Bögen werden als kurze Geraden geschrieben, die Ansicht ohne Perspektive gerechnet.

## v1.0.0-rc.53 – 2026-12-04

- **3D-Ansicht: keine Nahtlinien mehr:** An Zylindern, Bohrungen, Kegeln und Verrundungen wird die Naht der Fläche nicht mehr als Strich längs über die Fläche gezeichnet. Zu sehen sind nur noch die echten Kanten – an einem Radius der Anfang und das Ende.

## v1.0.0-rc.52 – 2026-12-04

- **Zeichnung: Einfrieren beim Bemaßen großer Baugruppen:** Bei jedem gesetzten Maß, jedem Esc und jedem Werkzeugwechsel wurde das ganze Blatt neu aufgebaut; bei Baugruppen mit zehntausenden Kanten lief dabei nach einigen Dutzend Maßen der Speicher voll und das Fenster blieb stehen. Das Blatt bleibt jetzt stehen, wenn sich nichts darauf ändert; bei einem neuen, verschobenen oder gelöschten Maß bleiben die Kanten der Ansichten erhalten und nur Maße und Texte werden ersetzt. Kanten, Schnitte und Achsen werden dabei nicht neu berechnet.
- **Zeichnung: fast parallele Kanten:** Zwei Kanten, deren Linien sich erst weit außerhalb des Blatts treffen, gelten beim Bemaßen als parallel (Abstand statt eines riesigen Winkelbogens). Eine gerade Kante aus sehr vielen Teilstücken wird ohne Wartezeit gefunden.

## v1.0.0-rc.51 – 2026-12-04

- **Zeichnung: Ansichten bleiben in einer Linie:** Die Draufsicht lässt sich nur noch nach oben und unten verschieben, die Seitenansicht nur seitlich – beide bleiben in der Flucht der Vorderansicht. Wird die Vorderansicht verschoben, gehen Draufsicht und Seitenansicht mit. Die Isometrie und Detailansichten bleiben frei verschiebbar.

## v1.0.0-rc.50 – 2026-12-04

- **Zeichnung: Bemaßen mit einem Werkzeug:** „Maß“ (Taste D) erkennt aus dem Angeklickten die Maßart – eine Kante gibt ihre Länge, ein Kreis den Durchmesser, ein Bogen den Radius, zwei Punkte oder zwei parallele Kanten den Abstand, zwei Kanten, die nicht parallel sind, den Winkel, ein Punkt und eine Kante den Abstand quer zur Kante.
- **Zeichnung: das Maß hängt an der Maus:** Nach dem Anklicken folgt das Maß als Vorschau der Maus, ein Klick setzt es ab, das Werkzeug bleibt für das nächste Maß aktiv. Bei schrägen Strecken entscheidet die Maus: darüber oder darunter waagerecht, daneben senkrecht, sonst ausgerichtet. Beim Winkel wählt sie einen der vier Sektoren, bei Radius und Durchmesser Richtung und Länge der Hinweislinie. Die Maßlinie eines ausgerichteten Maßes kann auf beiden Seiten liegen.
- **Zeichnung: Fangpunkte:** Ecken und Kreismitten werden unter der Maus markiert. Punkte mitten auf einem Bogen fangen den Klick nicht mehr – ein Klick auf einen Kreisrand trifft den Kreis.
- **Zeichnung: Maße auswählen, ziehen, löschen:** Ein Klick wählt ein Maß, Entf löscht es. Beim Ziehen folgen Maßlinie und Maßzahl der Maus; die Zahl rastet in der Mitte ein und lässt sich über die Hilfslinien hinausziehen, die Maßlinie geht dann mit. Esc nimmt zuerst die Auswahl zurück und beendet dann das Werkzeug.
- **Zeichnung: genaue Kantenlängen:** Eine gerade Kante, die ohne Ecke in eine Verrundung übergeht, wird bis zum Übergang gemessen (144 statt 145,57); eine lange gerade Kante wird nicht mehr für einen großen Bogen gehalten.

## v1.0.0-rc.49 – 2026-12-04

- **Zeichnung als eigener Arbeitsbereich:** Die Zeichnung ist kein Fenster mehr, sondern steht neben KONSTRUKTION und FERTIGUNG in der Auswahl des Arbeitsbereichs. Das Blatt nimmt den Platz der 3D-Ansicht ein, die Werkzeuge liegen in der Werkzeugleiste (Ansichten, Bemaßung, Mittellinien, Maße ordnen, Text, Symbole, Tabellen, Ausgabe). Mausrad zoomt zur Maus, mittlere Taste verschiebt, „Einpassen“ zeigt das ganze Blatt.
- **Zeichnung: Kanten leuchten auf:** Die Kante unter dem Mauszeiger wechselt die Farbe – mit allem, was ohne Ecke an sie anschließt (ein Kreis, ein Bogen, eine teilweise verdeckte Kante).
- **Zeichnung: Linienbreiten und Maßpfeile einstellbar:** Sichtbare Kanten, verdeckte Kanten sowie Maße und Mittellinien haben je ihre Breite; die Maßpfeile gibt es gefüllt, offen, als Schrägstrich oder als Punkt.
- **Zeichnung: Maßarten:** Waagerecht, senkrecht, ausgerichtet, Winkel (auch durch zwei Kanten), Radius, Durchmesser, Kettenmaß, Bezugsmaß, Koordinatenmaß, Bogenlänge, Fase, Durchmesser in der Seitenansicht (mit Ø), verkürzter Radius, Mittenabstand, kleinster und größter Abstand zweier Kreise, Bohrungsinfo (z. B. 4× Ø6,8), Neigung und Kegel (1:n mit Zeichen), Gesamtmaße einer Ansicht. Radius, Durchmesser und Bogenlänge greifen an jedem Bogen, auch an Verrundungen, die ohne Ecke in gerade Kanten übergehen.
- **Zeichnung: Eigenschaften je Maß:** Text vor der Zahl, Nachkommastellen, eigener Text mit {value}, Abmaße übereinander („+0,1/-0,05“), Grenzmaße, Hilfsmaß in Klammern, theoretisch genaues Maß im Rahmen, Prüfmaß im Oval, nicht maßstäblich, zweite Einheit, Maßzahl verschieben, überstumpfer Winkel und Nebenwinkel. Die Eigenschaften öffnet „⋯“ in der Maßliste oder ein Doppelklick auf das Maß. Hilfsmaße stehen nicht im Prüfplan.
- **Zeichnung: Mittellinien:** Mittenkreuz an Kreisen und Bögen, Mittellinie zwischen zwei Kanten, Lochkreis durch drei Bohrungen (lässt sich wie ein Kreis bemaßen), Kantenverlängerung bis zum Schnittpunkt zweier Kanten – der Punkt lässt sich bemaßen.
- **Zeichnung: Maße ordnen:** „Maße anordnen“ legt die waagerechten und senkrechten Maße jeder Ansicht gestaffelt neben die Ansicht; „Maßunterbrechung“ unterbricht Linien an den Maßzahlen.
- **Zeichnung: Text, Symbole, Tabellen:** Freier Text ohne Pfeil, Positionsnummer im Kreis, Schweißsymbol (Kehlnaht, V-, I-, HV- und Lochnaht, ringsum, Gegenseite), Bohrungstabelle mit Nummern an den Bohrungen der Draufsicht.
- **Zeichnung: fehlende Umrisskanten:** An Rohren und Wellen entlang einer Hauptachse fehlte in den Ansichten oft der Umriss, oder er war gestrichelt. Die Umrisssuche übergeht Flächenstücke nicht mehr, die genau in Blickrichtung liegen, und prüft Kanten auf dem Umriss runder Körper beidseits.
- **Zeichnung: Schnitt:** Die Schnittlage liegt von selbst auf der Achse, die die meisten Bohrungen und Wellen teilen; im Halbschnitt einer Baugruppe werden damit die Wände geschnitten und schraffiert. Scheitert der Schnitt eines Körpers, bleibt er ungeschnitten stehen, statt zu fehlen.
- **Zeichnung: Absturz bei manchen STEP-Dateien:** Dateien mit Dreiecken ohne Fläche brachten die Zeichnung zum Abbruch; sie wird jetzt gezeichnet.
- **Sprachen:** Alle neuen Texte der Zeichnung in 26 Sprachen.

## v1.0.0-rc.48 – 2026-12-01

- **Adaptives Schruppen: glatte Bahn:** Die Bahn von 2D-Adaptiv und adaptivem 3D-Schruppen war wellig, lief jede zweite Bahn in der Gegenrichtung zurück und tauchte in einer Ecke ein. Jetzt taucht das Werkzeug mit einer Helix an der breitesten Stelle ein, weitet sie Ring um Ring auf und arbeitet dann in glatten Bahnen an der Materialfront entlang – immer in der gewählten Fräsrichtung, dazwischen eine Rückfahrt durch den freien Bereich. Die Rückfahrt läuft mit dem Übergangsvorschub aus den Schnittdaten der Bearbeitung. Schmale Nuten und dünne Reste werden wie bisher Schritt für Schritt geräumt. Durch die Rückfahrten wird der Weg länger.
- **Fertigung: zuerst das Werkzeug, aus der ganzen Werkzeugtabelle:** Ein Klick auf eine Bearbeitung öffnet zuerst die Werkzeugauswahl; sie zeigt die Werkzeuge des Dokuments, die eigenen Bibliotheken und die Musterbibliotheken, mit Suchfeld. Ein Werkzeug aus einer Bibliothek wird beim Wählen ins Dokument übernommen. Dieselbe Auswahl öffnet „Auswählen …“ im Fenster der Bearbeitung.
- **Werkzeugauswahl mit Vorschaubild:** Neben der Liste steht die Zeichnung des Werkzeugs unter dem Mauszeiger mit seinen Daten (Typ, Durchmesser, Eckenradius, Schneiden, Längen, Drehzahl, Vorschub).
- **Fertigung: gerechnet wird mit OK:** Solange das Fenster einer Bearbeitung offen ist, wird die Werkzeugbahn nicht mehr nach jeder Änderung neu berechnet, sondern mit „OK“. „Vorschau berechnen“ rechnet die Bahn, ohne das Fenster zu schließen; „Abbrechen“ verwirft die Änderungen.
- **Einstellungen: Fenster bleibt nicht hängen:** Scheitert das Neuzeichnen der Ansicht nach „Übernehmen“, schließt das Fenster trotzdem; die Einstellungen sind gespeichert, der Fehler steht in der Statuszeile.

## v1.0.0-rc.47 – 2026-11-28

- **Start: Meldung statt halber Oberfläche:** Scheiterte beim Start etwas – eine gespeicherte Einstellung, mit der das Programm nicht zurechtkommt, oder fehlende 3D-Grafik –, blieb eine halbe Oberfläche stehen, die keine Eingabe annahm; auch eine Neuinstallation half nicht, weil die Einstellungen erhalten bleiben. Jetzt zeigt das Programm den Fehler und bietet an, mit den Standardeinstellungen zu starten. Designs, Werkzeuge und Materialien bleiben dabei erhalten.
- **Drehen: NC-Prüfung kennt eingetippte Einstiche und Bohrungen:** Ein Einstich mit angegebenem Grund-Ø und eine Bohrung mit angegebenem Ende Z, die nicht im Modell stehen, meldete die Prüfung als „Fertigkontur verletzt“. Jetzt gelten sie als gewollt, soweit sie eingetippt sind.
- **Drehen: Innendrehen ohne Bohrung im Modell:** Statt einer leeren Bahn ohne Meldung sagt die Bearbeitung jetzt, dass im Modell keine Bohrung ist, die größer ist als die Vorbohrung.
- **Drehen: Fenster öffnet beim richtigen Reiter:** Einstechen, Gewinde, Abstechen, Bohren und Innendrehen öffnen auf dem Reiter „Durchgänge“, wo ihre Z-Werte stehen.
- **Einstellungen: „Farbdesign“ statt „Design“:** Die Farben der Oberfläche heißen in den Einstellungen jetzt „Farbdesign“ (Gruppe, „Farbdesign als Datei“ und die Meldungen dazu) – „Design“ bleibt das Wort für die Konstruktion.
- **Sprachen: Fachwörter vereinheitlicht:** In 25 Sprachen sind die Wörter für Senkung, Schwenkdatensatz, Ansatz, Rippe, Gewebe und Boden durchgesehen; je Sprache steht jetzt ein Wort dafür, falsche Wörter sind berichtigt.

## v1.0.0-rc.46 – 2026-11-27

- **Drehen: Werkzeug wird von selbst angelegt:** In einem neuen Design brach jede Dreh-Bearbeitung ab, weil kein passendes Werkzeug in der Bibliothek war. Jetzt wird das übliche Werkzeug angelegt (Drehmeißel, Stechmeißel 3 mm, Gewindedrehmeißel 60°, Bohrstange) und in der Statuszeile genannt.
- **Drehen: Postprozessor passt zum Setup:** Ein Dreh-Setup wurde mit dem Fräs-Postprozessor ausgegeben, nur mit einer Warnung. Jetzt nimmt ein Dreh-Setup von selbst den Dreh-Postprozessor derselben Steuerung (Fanuc, LinuxCNC, Okuma), ein Fräs-Setup den zum Fräsen – solange im NC-Fenster kein anderer gewählt ist.
- **Drehen: Einstich und Gewinde:** Ohne Angaben entstand eine leere Bahn ohne Meldung. Einstich und Gewinde bekommen jetzt Startwerte aus dem Teil (Einstich in der Mitte, Gewinde vom Anfang des Teils); fehlt eine Angabe, sagt die Bearbeitung, welche – etwa „Kein Einstich im Modell an dieser Stelle – Grund-Ø angeben“.
- **NC-Prüfung: Gravuren:** Gravieren, Projizieren und V-Gravur schneiden mit Absicht ins fertige Teil; die Prüfung meldete jede dieser Bahnen als „Bahn schneidet ins fertige Teil“. Jetzt darf eine Gravur so tief gehen, wie ihre Tiefe sagt – gemeldet wird nur, was tiefer schneidet.
- **Blech: Seitenlasche an der geschlossenen Ecke:** An einer geschlossenen Ecke entfiel die Seitenlasche bisher. Jetzt schließt sie die Ecke: Die Lasche endet vor der Ecke, ihre Seitenlasche liegt innen an der Nachbarlasche an. Das gilt für rechtwinklige Ecken mit 90°-Laschen; wollen beide Laschen an derselben Ecke eine Seitenlasche, entsteht eine.
- **Blech: Biegelinien anzeichnen:** Im Schneidprogramm (Schachteln) lassen sich die Biegelinien vor dem Schneiden anzeichnen – der Laser mit kleiner Leistung, die Fräse ritzt (Tiefe einstellbar, 0,1 mm vorgegeben). Plasma und Wasserstrahl lassen das Anzeichnen aus. Die Vorschau zeigt die Linien rot gestrichelt.
- **Fläche versetzen und Schale: Pfeil im Modell:** Beim Versetzen einer Fläche und bei der Schale steht jetzt wie bei der Extrusion ein Pfeil mit Wertefeld an der Fläche; der Abstand bzw. die Wandstärke lässt sich daran ziehen oder eintippen.
- **Rohr rechnet schneller:** Rundungen im Pfad eines Rohrs werden als echte Bögen gerechnet statt aus vielen kurzen Stücken – ein Rohr mit Rundungen braucht rund ein Zehntel der Zeit.
- **Sprachen:** Alle 24 weiteren Sprachen sind auf dem Stand von Englisch und Chinesisch – je über 600 Texte kamen dazu, vor allem kurze Bezeichnungen in Fenstern und Listen, die bisher deutsch erschienen.

## v1.0.0-rc.45 – 2026-11-26

- **Skizze, Versatz: ganze Konturen, beide Seiten, mit der Maus:** Eine Kontur aus mehreren Stücken (Linien und Bögen, die aneinanderhängen, oder ein importierter Umriss) wird als Ganzes versetzt. „Nach beiden Seiten“ legt die Kopie auf beide Seiten der Kontur. Mit „Mit der Maus zeigen“ folgt der Abstand der Maus (in Schritten von 0,1 mm, mit Alt frei); die Vorschau zeigt das Ergebnis, ein Klick übernimmt den Abstand.
- **Blech: DXF der Abwicklung mit Biegerichtung:** Im DXF liegt jetzt die Mittellinie jeder Biegung auf einer eigenen Ebene – BIEGUNG_AUF (rot) für Biegungen nach oben, BIEGUNG_AB (blau) für Biegungen nach unten – und Nummer, Winkel und Radius stehen als Text daneben (Ebene BIEGETEXT). Die Ebenen haben Farben. Anfang und Ende jeder Biegezone liegen wie bisher auf BIEGUNG, der Umriss auf Ebene 0.
- **Blech: Richtung in der Biegetabelle:** Bei Laschen, die nach unten gebogen sind, stand bei der zweiten Biegung und bei Seitenlaschen teils die falsche Richtung in der Biegetabelle, in der CSV-Datei und in der Zeichnung. Jetzt stimmt sie.
- **Rotation: Hinweis statt leerem Feature:** Wer bei der Rotation „Bereiche anklicken“ wählte und ohne gewähltes Profil auf OK ging, bekam ein leeres Feature. Jetzt kommt wie bei der Extrusion der Hinweis, zuerst ein Profil anzuklicken.
- **Fertigung: 2D-Kontur an der unteren Außenkante:** Wurde für eine 2D-Kontur die untere Außenkante des Teils angeklickt, meldete die Bearbeitung „Werkzeug zu groß für die Kontur“ – die Kontur wurde von der Seitenwand statt von der Bodenfläche genommen. Jetzt entsteht die Bahn.
- **Große Designs rechnen noch einmal schneller:** Das Aufzählen der Kanten und Flächen eines Körpers brauchte bei Körpern mit sehr vielen Kanten (Schrift, Gewinde) über eine Sekunde je Aufruf, jetzt Millisekunden. Das Konstruktionstestteil rechnet in rund der halben Zeit; auch das Anwählen von Kanten und Flächen an solchen Körpern reagiert schneller.
- **Rust-Kern: Blech und Bohrbilder:** Der Rust-Kern (Voreinstellungen → Konstruktion → Geometriekern) rechnet jetzt auch Blechteile mit Laschen und Bohrungen mit Bohrbild. Extrusionen mit Schrägungswinkel, Gewindebohrungen und einzeln angeklickte Skizzenbereiche rechnet weiter OpenCascade für das ganze Design. Der Rust-Kern bleibt experimentell.

## v1.0.0-rc.44 – 2026-11-26

- **Messen auf Netzkörpern, ganz:** Auf einem Netzkörper (STL, 3MF, OBJ, PLY) werden jetzt Elemente erkannt wie am Volumenkörper: ebene Flächen (Flächeninhalt, Umfang), gerade Kanten (Länge), Bohrungen und Zylinder (Durchmesser, Tiefe), Kreise am Rand einer Bohrung und Ecken. Damit gehen auch dort Mittenabstand, Abstand Fläche–Fläche und Winkel.
- **Messen im Schnitt:** Bei eingeschalteter Schnittansicht lässt sich die Schnittfläche anklicken und ein Punkt auf der Schnittkante – so wird z. B. eine Wandstärke direkt am Schnitt gemessen. Was der Schnitt weggenommen hat, wird nicht mehr getroffen.
- **Messen: mehrere Messungen behalten:** „Merken“ lässt eine Messung in der Ansicht stehen, während die nächste gemessen wird; die gemerkten stehen im Fenster in einer Liste und lassen sich einzeln oder alle entfernen. „Kopieren“ legt alle Messungen als Text in die Zwischenablage. Beim Überfahren leuchtet eine Bohrung als Ganzes auf, Kanten auch in der schattierten Ansicht. Das Fenster „Messen“ stellt sich neben ein offenes Feature-Fenster statt darüber.
- **Zoll an mehr Stellen:** Mit der Einheit Zoll zeigen und nehmen jetzt auch die Wertefelder beim Zeichnen in der Skizze Zoll (samt Hinweis am Mauszeiger), ebenso die Felder im Blechfenster, die Eingabefenster der Features und die Vorschübe (in/min). Die Zeichnung bemaßt in Zoll und sagt das im Schriftfeld. Eine Eingabe mit Einheit („12mm“, „0.5in“) gilt weiter so, wie sie dasteht. NC-Programme bleiben metrisch (G21), ebenso die Längen der Normteile.
- **Blech: Laschen an den Seitenkanten einer Lasche:** Jede Lasche an einer geraden Kante kann an ihrem Anfang und ihrem Ende eine Seitenlasche bekommen (Länge und Biegewinkel; + biegt zur Seite hin, zu der die Lasche gebogen ist, − von ihr weg) – etwa für die Ecken eines Kastens. Die Seitenlaschen stehen im 3D-Modell, in der Abwicklung und in der Biegetabelle (als „1A“, „1B“). An einer geschlossenen Ecke und wo die Lasche um eine Ecke weiterläuft, entfällt sie.
- **Große Designs rechnen schneller:** Ein Schritt mit angeklickten Kanten (Fase, Verrundung, Flächen aus Kanten) sah bisher bei jedem Körper des Designs alle Kanten an – ein Gewinde oder eine Schrift hat Tausende. Jetzt werden Körper übergangen, die vom angeklickten Punkt weg liegen: das Konstruktionstestteil mit 39 Körpern rechnet in rund einem Drittel der Zeit.
- **Rust-Kern: Fase und Verrundung:** Der Rust-Kern (Voreinstellungen → Konstruktion → Geometriekern) rechnet jetzt auch Fasen (ein Abstand) und Verrundungen (fester Radius) an geraden Außenkanten zwischen ebenen Flächen, solange sich die gewählten Kanten nicht in einer Ecke treffen. Alles andere – Kanten, die sich in einer Ecke treffen, runde Kanten, Fasen mit zwei Abständen, Senkungen – rechnet wie bisher OpenCascade für das ganze Design.
- **Prüfung der Pakete:** Der Starttest der gebauten Programme (Windows, Linux, macOS) startet das Programm jetzt mit einer Datei und prüft, dass sie geöffnet wird – so wie bei einem Doppelklick auf die Datei.

## v1.0.0-rc.43 – 2026-11-25

- **Messen: die Maße stehen im Modell:** Was gemessen wird, steht jetzt in der Ansicht am Element – eine Notiz mit Hinweislinie (beim Kreis Durchmesser und Mittelpunkt, bei der Kante die Länge, bei der Fläche Flächeninhalt und Umfang). Zwischen zwei Elementen sind die Abstände als farbige Maßlinien mit Schild gezeichnet: Mittenabstand blau, normaler Abstand violett, kleinster Abstand orange; der Winkel zwischen zwei Kanten oder Flächen hat eine eigene Notiz. Die Notizen weichen dem Rand der Ansicht und dem Fenster „Messen“ aus. Die erste gewählte Fläche ist grün, Kanten sind rot hervorgehoben.
- **Messen in der Baugruppe:** Bei einem Körper, den die Baugruppe verschoben oder gedreht hat, wurde in der unbewegten Lage gemessen – Abstände zwischen zwei Körpern waren falsch, die Markierung saß daneben. Jetzt wird dort gemessen, wo der Körper steht.
- **Messen auf Netzkörpern:** Auf einem Netzkörper (STL, 3MF, OBJ, PLY) reagierte das Messen nicht. Jetzt lassen sich Punkte auf dem Netz anklicken (nahe einer Dreiecksecke rastet der Punkt dort ein) und der Abstand zweier Punkte messen.
- **Messen, Kleineres:** Zwei Kreise auf einer Achse (z. B. am Drehteil) zeigten kein Maß – jetzt Mittenabstand und Abstand ihrer Ebenen. Eine Fläche und eine Bohrung senkrecht dazu zeigen den Abstand der Öffnung zur Fläche. Fläche und Kreis in parallelen Ebenen galten als 90° statt parallel. Zwei Punkte heißen „Abstand“ statt „Mittenabstand“. Große Designs mit vielen Körpern brauchen beim Messen deutlich weniger Speicher.

## v1.0.0-rc.42 – 2026-11-25

- **Messen durch Anklicken von Elementen:** Statt zweier Punkte wird angeklickt, was gemessen werden soll – eine Ecke, eine Kante, eine Fläche oder eine Bohrung. Das Fenster „Messen“ zeigt, was es ist: bei einer Bohrung Durchmesser, Tiefe (oder „durchgehend“), Senkung und die Mitte der Öffnung – die Bohrung wird als Ganzes erkannt, gleich welche ihrer Flächen angeklickt wird; bei einem Kreis Durchmesser und Mittelpunkt, bei einem Bogen Radius, Winkel und Bogenlänge, bei einer Kante die Länge, bei einer Fläche Flächeninhalt und Umfang. Ein zweites Element zeigt, was zwischen beiden gilt: Mittenabstand zweier Bohrungen (quer zu den Achsen, mit ΔX, ΔY, ΔZ), Abstand paralleler Flächen oder Kanten, Mitte zur Fläche, kleinster Abstand und Winkel. Ein dritter Klick beginnt eine neue Messung. Die gewählten Elemente sind im Modell eingefärbt.
- **Rust-Kern: jedes Design lässt sich rechnen:** Mit der Einstellung „Rust-Kern“ (Voreinstellungen → Konstruktion → Geometriekern) blieb ein Schritt, den dieser Kern nicht kann, bisher mit „noch nicht unterstützt“ stehen. Jetzt rechnet der Rust-Kern die Designs, die er ganz rechnen kann (Grundkörper, Extrusion, Rotation, Bohrung, Muster, Spiegeln, Verschieben, Skalieren, Kombinieren); enthält ein Design einen anderen Schritt (z. B. Verrundung, Fase, Kegelsenkung) oder scheitert der Rust-Kern an einem Schritt, rechnet OpenCascade dieses Design von selbst. Welcher Kern gerechnet hat, steht rechts unter MODELL. Der Rust-Kern bleibt experimentell und ist deutlich langsamer.

## v1.0.0-rc.41 – 2026-11-25

- **Linux-Pakete wieder dabei:** Bei v1.0.0-rc.40 brach der Bau von AppImage und tar.gz ab (die Liste der Dateitypen hatte für den AppImage-Bau die falsche Form), die Veröffentlichung hatte deshalb keine Linux-Dateien. Inhaltlich gleich mit rc.40.

## v1.0.0-rc.40 – 2026-11-25

- **WerkFab als Standardprogramm für STEP und andere Dateien:** Das installierte Programm lässt sich für STEP-, IGES-, STL-, OBJ-, 3MF- und PLY-Dateien wählen (Windows: Rechtsklick auf die Datei → „Öffnen mit“ → WerkFab → „Immer“, oder Einstellungen → Apps → Standard-Apps). Der Installer nimmt diese Dateitypen dem Programm, das sie bisher öffnet, nicht weg – er trägt WerkFab nur zur Auswahl ein; das eigene Format .ofab öffnet WerkFab von selbst. Ein Doppelklick auf eine Datei öffnet sie: ein .ofab-Design als eigenen Reiter, eine STEP-, IGES- oder Netzdatei in einem neuen Design mit dem Namen der Datei. Läuft WerkFab schon, geht die Datei in das offene Fenster. Gilt für die installierte Fassung (Windows-Installer, macOS-App); beim Linux-AppImage und beim entpackten Programm lässt sich WerkFab über „Öffnen mit“ → Programm wählen angeben.

## v1.0.0-rc.39 – 2026-11-24

- **3MF-Dateien aus Slicern lassen sich einfügen:** Ein 3MF-Projekt aus Bambu Studio oder Orca Slicer (z. B. von MakerWorld) wurde mit „Keine Dreiecke in der 3MF-Datei gefunden“ abgelehnt. Solche Dateien halten die Dreiecke in eigenen Dateien des Pakets und verweisen im Hauptmodell nur darauf; WerkFab liest jetzt alle Modelldateien des Pakets und setzt die Teile mit ihrer Lage und Skalierung auf der Bauplatte zusammen.

## v1.0.0-rc.38 – 2026-11-24

- **Einheiten: metrisch oder imperial:** Voreinstellungen → Allgemein → „Einheiten“: „Metrisch (mm)“ oder „Imperial (Zoll)“. Mit Zoll zeigen und nehmen die Längenfelder der Eigenschaften, die Wertfelder an den Pfeilen am Körper und die Skizzenmaße Zoll; Messen, Kantenlänge, Volumen und Oberfläche des Körpers stehen in Zoll, in³ und in². Ein getipptes „12mm“ oder „0.5in“ (auch 0.5") gilt in jeder Einstellung. Das Modell selbst bleibt unverändert – die Einstellung lässt sich jederzeit umschalten; der Browser zeigt sie unter Dokumenteinstellungen. Ausdrücke mit Parametern rechnen weiter in Millimetern. Noch metrisch: die Wertfelder beim Zeichnen in der Skizze, Blech- und Normteil-Fenster, Vorschübe (mm/min), die Zeichnung und die NC-Programme.

## v1.0.0-rc.37 – 2026-11-24

- **Startseite:** WerkFab beginnt mit einer Startseite statt mit dem leeren Design. Links stehen „Neues Design“, „Datei öffnen …“, das Einfügen von STEP, IGES oder Netzen, die Fusion-Zeitachse, die vier Beispiele, die Lernaufgaben, die Hilfe und die Voreinstellungen; in der Mitte die Designs dieses Computers mit Vorschaubild, das zuletzt geänderte zuerst, mit Suche. Ein Klick auf ein Design öffnet es. Das Haus-Symbol oben links holt die Seite jederzeit zurück, Esc oder „Weiter zum Design“ schließt sie. Abschalten: Haken „Startseite beim Start zeigen“ auf der Seite oder unter Voreinstellungen → Allgemein.
- **Körper im Browser: „Löschen“ und „Kopie speichern unter …“:** Der Rechtsklick auf einen Körper im Browser hat zwei neue Einträge. „Löschen“ entfernt den Körper (als Schritt „Körper entfernen“ in der Zeitleiste, also rückgängig zu machen). „Kopie speichern unter …“ legt den Körper als eigenes Design ab – die Form ohne ihre Zeitleiste, mit Name und Material; das offene Design bleibt, wie es ist. Sind mehrere Körper gewählt, gelten beide Einträge für alle.

## v1.0.0-rc.36 – 2026-11-23

- **Fusion-Designs mit Zeitachse einlesen:** EINFÜGEN → „Fusion-Zeitachse“. Eine .f3d-Datei ist ein geschlossenes Format; die Zeitachse gibt Fusion aber über seine Skript-Schnittstelle heraus. Das mitgelieferte Skript „WerkFabExport“ (im Fenster über „Skript speichern …“, einmal in Fusion unter Skripte und Zusatzmodule hinzufügen) schreibt zu einem Design die Datei „Name.fusion.json“. WerkFab baut daraus die Zeitachse Schritt für Schritt nach: Skizzen, Extrusion, Rotation, Bohrung, Verrundung, Fase und Schale werden eigene, änderbare Features; Benutzerparameter kommen als Parameter mit. Jeder Schritt wird gegen Volumen, Körperzahl und Schwerpunkt aus Fusion geprüft. Was sich nicht nachbauen lässt (z. B. eingefügte Basiskörper, Lofts, Muster), kommt als STEP-Stand des Modells an dieser Stelle der Zeitachse – die Form stimmt also immer. Am Ende zeigt ein Bericht, was aus jedem Schritt geworden ist. Skizzen kommen mit festen Maßen, ohne Abhängigkeiten. Wer eine .f3d-Datei öffnet, bekommt diesen Weg erklärt.
- **Pfeile beim Verschieben:** „Verschieben/Kopieren“ zeigt am Körper drei Pfeile zum Anfassen – rot für X, grün für Y, blau für Z. Ein Pfeil lässt sich mit der Maus ziehen (0,1-mm-Schritte, mit Umschalt ganze Millimeter); ein Rahmen zeigt die neue Lage, der Wert steht in der Statuszeile und im Befehlsfenster. Ist eine Drehung um Z eingetragen, drehen sich die Pfeile mit.
- **Speicherort für die Designs:** Im Datenpanel steht oben „Speicherort“: „Im Programm (dieser Computer)“ wie bisher oder ein Ordner des Computers – auch ein Netzlaufwerk, ein synchronisierter Ordner oder ein USB-Stick. Mit einem Ordner liegt jedes Design als .ofab-Datei dort (mit den eingefügten Dateien), wird nach jeder Änderung neu geschrieben, folgt beim Umbenennen dem Namen und verschwindet beim Löschen. .ofab-Dateien, die in den Ordner kopiert werden, erscheinen im Datenpanel; von außen geänderte Dateien werden beim Öffnen des Programms und mit „Ordner neu einlesen“ (⟳) übernommen. Die gespeicherten Versionen (Strg+S) bleiben im Programm. Dieselbe Einstellung steht unter Voreinstellungen → Daten und Speicher. Im Browser fragt dieser nach einem Neustart erneut nach der Freigabe („Ordner verbinden“); Firefox und Safari kennen keine Ordner als Speicherort.

## v1.0.0-rc.35 – 2026-11-22

- **Anzeige des Werkstücks einstellen:** Das neue Fenster „Anzeige“ (Knopf ◐ in der Navigationsleiste, auch unter ANSICHT) fasst die Einstellungen zusammen: Darstellungsstil, Körperfarbe, Oberfläche (matt, normal, glänzend), Kantenfarbe, Kamera (Perspektive oder orthogonal) mit Blickwinkel, Hintergrund sowie Raster, Achsen, Bodenschatten und Ansichtswürfel. Änderungen wirken sofort und bleiben gespeichert; „Zurücksetzen“ stellt den Auslieferungszustand her. Dieselben Einstellungen stehen unter Einstellungen → Grafik.
- **Zwei neue Darstellungsstile:** „Verdeckte Kanten“ zeigt das Teil als Strichzeichnung ohne die Kanten auf der Rückseite, „Transparent“ macht die Körper durchsichtig, sodass Bohrungen und Taschen im Inneren zu sehen sind (Deckkraft einstellbar). Körper mit eigenem Aussehen behalten ihre Farbe.
- **Orthogonale Kamera per Knopf:** ANSICHT → „Orthogonal“ schaltet die Perspektive aus und wieder ein.
- **Navigationsleiste verschiebbar:** Am Griff links (oder an einer freien Stelle) lässt sich die Leiste an eine andere Stelle der Ansicht ziehen; der Platz bleibt gespeichert, ein Doppelklick auf den Griff setzt sie zurück. Auch das Fenster „Anzeige“ lässt sich verschieben.
- **Hinweise an den Icons:** Bleibt die Maus auf einer Schaltfläche stehen, erscheint eine kleine Blase mit dem Namen, der Taste und einer kurzen Erklärung, was der Befehl tut – in der Werkzeugleiste, in den Aufklapp-Menüs der Gruppen, in der Navigationsleiste, der Kopfzeile und der Zeitachse. Alle Befehle der Werkzeugleiste haben jetzt eine Erklärung (vorher zeigten viele nur ihren Namen noch einmal), auch jede Fräs- und Drehbearbeitung. Beim Wandern von Icon zu Icon kommt der nächste Hinweis sofort. Abschaltbar in den Einstellungen („Hinweise an den Schaltflächen“).

## v1.0.0-rc.34 – 2026-11-22

### Konstruktion
- **Fläche anklicken, dann den Befehl:** Ein Klick auf einen Körper merkt sich die Fläche unter der Maus (hellblau), Strg oder Umschalt + Klick nimmt weitere dazu oder wieder heraus. Der nächste Befehl nimmt sie: „Skizze“ (K) legt die Skizze gleich auf die ebene Fläche, Drücken/Ziehen (Q) und Extrusion (E) ziehen sie, Bohrung (H) setzt die Bohrung an die angeklickte Stelle, Schale, Formschräge, Fläche versetzen/ersetzen/löschen/verschieben, Aufdicken, Versatzfläche und Gewinde bekommen sie als Auswahl. Vorher musste immer erst der Befehl gestartet und dann die Fläche gewählt werden.
- **Entf löscht die gewählte Fläche:** Sind Flächen in der Ansicht angeklickt, öffnet Entf „Fläche löschen“ mit diesen Flächen – so verschwindet eine Bohrung, eine Rundung oder ein Zapfen (Wand und Deckfläche gemeinsam wählen). Den ganzen Körper entfernt Entf, wenn er im Browser gewählt ist oder mehrere Körper gewählt sind.
- **Versatzebene, Ebene unter Winkel und Mittelebene an einer Fläche:** Ist eine ebene Fläche gewählt, ist sie der Bezug der neuen Ebene („Gewählte Fläche“); zwei gewählte Flächen ergeben die Mittelebene dazwischen. Die Ebene behält die Lage, die die Fläche beim Anklicken hatte.
- **Esc bricht den Befehl ab:** Im offenen Befehlsfenster nimmt Esc ein neues Feature wieder weg und macht Änderungen an einem bestehenden rückgängig – wie „Abbrechen“. Vorher blieb das Feature mit den Vorgabewerten stehen, wenn gerade keine Auswahl lief.
- **Muster und Spiegeln nehmen das gewählte Feature:** Ist in der Zeitachse ein Schritt gewählt, wird er vervielfältigt (vorher immer der letzte).
- **Verschieben/Kopieren, Skalieren und Teilen** beginnen mit dem gewählten Körper (vorher immer mit dem letzten).
- **Flächenbefehle ohne Fläche** lassen sich nicht mehr mit OK abschließen – es kommt der Hinweis, zuerst eine Fläche anzuklicken.

### Fertigung
- **Esc nimmt eine neue Operation wieder weg:** Wer eine Operation aus der Werkzeugleiste startet und Esc drückt, hat danach keine leere Operation mehr im Browser. Bei einer bestehenden Operation beendet Esc wie bisher nur die Auswahl.

## v1.0.0-rc.33 – 2026-11-22

### Konstruktion
- **Körper in der Ansicht anklicken wählt ihn:** Ohne laufenden Befehl tat ein Klick in der 3D-Ansicht nichts – der Körper ließ sich nur im Browser wählen, und auch Kanten (für Verrundung/Fase) und Skizzenprofile (für Extrusion/Rotation) ließen sich nicht vorab anklicken. Jetzt wählt der Klick, was der Auswahlfilter erlaubt; ein Klick ins Leere hebt die Auswahl auf.
- **Mehrere Körper wählen:** Strg oder Umschalt + Klick (in der Ansicht oder im Browser) nimmt weitere Körper dazu oder wieder heraus, der Auswahlrahmen (Lasso) wählt jetzt wirklich alle Körper im Rahmen – vorher nur den ersten. Die gewählten Körper sind eingefärbt. Entf entfernt sie alle (ein Schritt „Körper entfernen“ je Körper, ein Rückgängig für alle), V und „Ausblenden“/„Isolieren“ im Kontextmenü gelten für alle, ebenso Darstellung zuweisen und Starrgruppe.
- **Auswahlrahmen auch über dem Modell:** Bei einer Mausbelegung mit freier linker Taste beginnt der Rahmen jetzt auch dann, wenn das Ziehen auf einem Körper startet (vorher nur neben dem Modell).
- **Zeichnung – Kante anklicken bemaßt sie:** Im Maß-Werkzeug genügt ein Klick auf eine Körperkante für ihr Längenmaß (vorher zwei Eckpunkte). Zwei Punkte und Kreise gehen wie bisher.
- **Zeichnung – Maßlinie mit der Maus ablegen:** Ein neues Maß folgt der Maus, der nächste Klick legt die Maßlinie ab – oberhalb oder unterhalb, rechts oder links der Kontur. Vorher stand es immer im festen Abstand oben bzw. rechts und musste nachgezogen werden.
- **Zeichnung – Esc beendet das Werkzeug:** Esc lässt zuerst ein Maß los, das noch an der Maus hängt, und beendet dann Maß, Detail und die anderen Werkzeuge der Zeichnung. Vorher blieb das Werkzeug an, bis man seine Schaltfläche noch einmal anklickte.

### Fertigung
- **Geometrie einer 2D-Operation:** Ein Klick auf eine schon gewählte Kantenkette nimmt sie wieder heraus, egal auf welche ihrer Kanten (vorher nur auf die zuerst angeklickte; sonst kam die Kette doppelt in die Auswahl).
- **Freifahren bei 5-Achs-Bearbeitung:** Bevor die Drehachsen einschwenken und nachdem sie zurückgeschwenkt sind, fährt das Werkzeug in Maschinenkoordinaten frei – erst Z ganz nach oben, dann X/Y weg vom Teil, nie beides zugleich. Im Postprozessor (Mehrachsen) einstellbar: „Z, dann X/Y“, „nur Z“ oder aus; die X/Y-Position ist Maschinen-Null oder eine eigene Position (z. B. eine Ecke des Verfahrbereichs). Heidenhain schreibt `L Z… M91` und `L X… Y… M91`, Sinumerik `G0 SUPA Z0 D0` und `G0 SUPA X… Y…`, Fanuc `G53 G0 Z0` und `G53 G0 X… Y…`. Gilt für 5-Achs-Simultan und bei Heidenhain auch vor dem Schwenken der Bearbeitungsebene. Voreinstellung: Z, dann X/Y auf Maschinen-Null – die Position vor dem ersten Lauf an die eigene Maschine anpassen.

## v1.0.0-rc.32 – 2026-11-21

- **4-Achs-Bearbeitung: Wände, die zur Drehachse zeigen** – neben einer solchen Wand (Längsnut mit radialen Flanken) schnitt der Fräser am Wandfuß ins Teil: geprüft wurde nur die Oberkante der Wand, am Nutgrund überdeckt dieselbe Werkzeugbreite aber einen größeren Winkel. Jetzt zählt die ganze Wand bis zum Grund, bei Schaft- und Kugelfräser, beim Schlichten und Schruppen. Was der gerade Fräser an einer radialen Wand nicht erreicht, bleibt als Rest stehen und wird in der Simulation gemeldet.
- **KI-Schnittstelle: `set_project` nimmt die eingebetteten Dateien** – ein gespeichertes Projekt (.ofab) mit importiertem STEP-Teil lässt sich samt `blobs` übergeben; vorher blieb der Import ohne Datei. Kommt eine fehlende Importdatei nachträglich an, rechnet das Modell von selbst neu.
- **Operation „Ecke“ (Restmaterial) rechnet schnell** – mit den Vorgabewerten stand die Anwendung über eine Minute still; dieselben Bahnen sind jetzt in einem Zehntel der Zeit da.
- **KI-Schnittstelle: `add_operation` folgt der Skizze** – 2D-Kontur, Tasche, Bohren, Fase usw. nehmen ohne weitere Angabe die zuletzt passende Skizze, wie beschrieben; vorher blieb die Operation mit „Keine Geometrie gewählt“ stehen.

### Konstruktion
- **Skizze – Werkzeugleiste neu geordnet:** ERSTELLEN (mit Bemaßung, Spiegeln, Mustern, Projizieren), ÄNDERN, ABHÄNGIGKEITEN, PRÜFEN (Messen), EINFÜGEN, AUSWÄHLEN, SKIZZE FERTIG STELLEN.
- **Skizzenpalette:** Optionen in einem Block – Linientyp, Ansehen, Skizzenraster, Fangen (mit Rasterweite), Schnitt, Profil, Punkte, Bemaßungen, Abhängigkeiten, projizierte und Konstruktionsgeometrien anzeigen. Darunter die Varianten des aktiven Werkzeugs (Rechteck, Kreis, Bogen, Projizieren) zum Umschalten.
- **Befehlsfenster in der Skizze:** Versatz, Abrunden, Fase, Verschieben/Kopieren, Drehen, Skalieren, rechteckige und runde Anordnung fragen ihre Werte in einem eigenen Fenster mit einem Feld je Wert (vorher eine Zeile mit Strichpunkten). Die Vorschau bleibt dahinter sichtbar; Enter übernimmt, Esc bricht ab.
- **Spiegeln, Versatz, Rechteck- und Kreis-Muster mit Auswahlfeldern:** Das Fenster hat ein Feld „Objekte“ (anklicken wählt, erneut anklicken nimmt heraus), bei Spiegeln ein Feld für die Spiegelachse, beim Kreis-Muster eines für den Mittelpunkt. Die Vorschau zeigt bei jeder Änderung, was entsteht; das Fenster verdeckt die Skizze nicht. Beim Versatz dreht „Umkehren“ die Seite.
- **Auswahlrahmen in der Skizze:** Mit dem Auswahlwerkzeug neben die Geometrie klicken und ziehen. Von links nach rechts (durchgezogener Rahmen) wählt, was ganz darin liegt; von rechts nach links (gestrichelt) alles, was der Rahmen berührt. Umschalt oder Strg fügt zur Auswahl hinzu. Der Rahmen füllt auch das Feld „Objekte“ der Befehlsfenster.
- **Auswahlrahmen für Körper:** Dieselbe Regel gilt im Modell. Bei den Maus-Belegungen, die die linke Taste frei lassen, genügt Ziehen neben dem Modell; sonst startet „Lasso“ den Rahmen. Vorher zählte nur der Mittelpunkt des Körpers.
- **Text in der Skizze:** Nach dem Setzen fragt ein Fenster Text, Schriftgröße und Drehung ab; Abbrechen nimmt den Text wieder heraus.
- **Skizzenebene:** Eine Skizze mit beschädigter oder nur als Name („XY“) angegebener Ebene hält das Programm nicht mehr an – sie liegt dann auf der genannten Ebene bzw. auf XY.
- **Zahl tippen, Enter – fertig:** Ist ein Befehlsfenster offen (Extrusion, Verrundung, Fase, Schale …), geht eine getippte Zahl ohne Klick in den Hauptwert; Enter übernimmt den Wert und schließt den Befehl ab (vorher: Feld anklicken, Enter, noch einmal Enter).
- **Extrusion:** Pfeil und Wertfeld sitzen auf dem angeklickten Profil (vorher in der Mitte aller Profile der Skizze). Ohne Profil lässt sich die Extrusion nicht mehr bestätigen, ebenso Verrundung und Fase ohne Kante – vorher blieb ein leeres Feature mit Fehler in der Zeitachse.
- **Bohrung durch Klick auf eine Fläche:** Ohne Skizze fragt „Bohrung“ (H) nach der Stelle auf einer ebenen Fläche. Der Klick legt die Skizze mit dem Punkt selbst an und öffnet das Bohrungsfenster; Durchmesser tippen, Enter. Vorher hieß es „Zuerst eine Skizze erstellen“.
- **Tasten in der Skizze:** E stellt die Skizze fertig und startet die Extrusion, O öffnet das Versatz-Fenster, M Verschieben/Kopieren, F Abrunden, I Messen. Die Ellipse hat dafür keine Taste mehr.
- **Zeichnung – Werkzeugleiste über dem Blatt:** ANSICHTEN (Schnitt, Detail), BEMASSUNG (Maß), TEXT (Hinweis), SYMBOLE (Oberfläche, Form/Lage, Bezug), TABELLEN (Stückliste, Prüfplan), AUSGABE (PDF, SVG). Die Liste an der Seite bleibt für die Einstellungen.
- Tastenhinweise in der Skizze stimmen: Polygon (G), Langloch (U).

### Fertigung
- **Operationen im Browser ziehen:** Eine Operation lässt sich mit der Maus vor oder hinter eine andere ziehen, auch in ein anderes Setup. Ein Strich zeigt, wo sie landet.
- **Ausschneiden, Kopieren, Einfügen für Operationen:** im Kontextmenü und mit Strg+X, Strg+C, Strg+V – auch von einem Setup in ein anderes. Dazu im Kontextmenü: Notiz bearbeiten, Als Vorlage speichern, Werkzeugbibliothek.
- **Setup duplizieren** (Kontextmenü) kopiert das Setup mit allen Operationen; „Einfügen“ und „Einrichteblatt“ stehen dort ebenfalls.
- **5-Achs-Simultan mit Schaft-, Torus- und Konusfräsern:** Bisher ging es nur mit Kugelfräser. Andere Fräser werden geneigt und entlang ihrer Achse verschoben, bis sie am Teil anliegen, ohne es zu verletzen – geprüft an jedem Satz und alle paar Millimeter dazwischen, auch an steilen Flächen. Simulation und NC-Prüfung rechnen mit dem geneigten Fräser. Steuerungen ohne Werkzeugvektor bekommen die senkrechte 3-Achs-Bahn desselben Werkzeugs.
- **Werkzeugachse wählbar:** Flächennormale (wie bisher), durch einen Punkt, durch eine Linie parallel zu X oder Y, fest zur Vorschubrichtung (nur Voreil- und Seitenwinkel).
- **5-Achs-Wälzfräsen:** Die Flanke des Fräsers legt sich an schräge Wände (3D-Kontur, Steil & Flach). Der Schrägungswinkel kommt aus dem Modell, die Lage aus der Konturbahn – so genau wie die 3-Achs-Kontur. Für Wände, die nach oben offen sind.
- **Mehr Einträge unter MEHRACHSEN:** 5-Achs-Simultan Spirale, Radial, Kontur, Hohlkehle, Projizieren, Flächen-Morph und 5-Achs-Wälzfräsen.
- Wälzfräsen an Wänden, die in der Höhe gewölbt sind: Der Fräser rückt von der Wand ab, bis sie seine gerade Flanke nur berührt (vorher schnitt er bis zu 0,4 mm in die Wölbung).
- **5-Achs-Simultan Projizieren:** Der Fräser steht jetzt in der Flächennormale unter der Kurve und taucht um die Tiefe entlang seiner Achse ein (vorher blieb die Bahn senkrecht).
- Geneigte Schaft- und Torusfräser werden auch auf halbem Weg zwischen zwei Sätzen geprüft; wo sie dort ins Teil schnitten (am Rand einer Fläche bis 0,3 mm), kommt ein eigener Satz dazu.
- NC-Prüfung bei 5-Achs-Sätzen: Schaft, Halter und Spannmittel werden mit dem geneigten Werkzeug geprüft (vorher senkrecht oder gar nicht).
- Klartext-Prüfung kennt LN-Sätze mit Werkzeugvektor.
- Voreil- und Seitenwinkel bei Zickzack-Bahnen: Hin- und Rückweg werden an den Zeilenenden nicht mehr ineinander geglättet.
- Die 5-Achs-Ausgabe ist durch Tests geprüft, nicht an einer Steuerung – vor dem ersten Lauf an der Maschine prüfen.

## v1.0.0-rc.31 – 2026-11-21

### Konstruktion
- **Zahnrad** (MODELL → Erstellen): Stirnrad gerade, schräg und als Pfeilrad, Hohlrad, Zahnstange, Kegelrad, Schnecke, Schneckenrad und Kettenrad (ISO 606). Evolventenflanken mit ausgerundetem Zahnfuß; Modul, Zähnezahl, Eingriffswinkel, Profilverschiebung, Flankenspiel, Schrägungswinkel, Bohrung, Achse und Lage sind einstellbar. Die Eigenschaften zeigen Teilkreis, Kopfkreis, Fußkreis und warnen bei Unterschnitt. Das Kegelrad hat eine vereinfachte Zahnform (Tredgold), das Schneckenrad keine Kehle.

### Fertigung
- **5-Achs-Simultan:** 3D-Schlichtoperationen (Parallel, HSC-Kontur, Spirale, Radial, Fluss, Flächen-Morph …) können das Werkzeug zur Fläche neigen – „5-Achs-Simultan“ in den Eigenschaften oder die neuen Einträge unter MEHRACHSEN. Nur mit Kugelfräser; größte Neigung, Voreil- und Seitenwinkel sind einstellbar. Wo Schaft oder Halter das Teil berühren würden, richtet sich das Werkzeug auf. Ausgabe als Werkzeugvektor: Heidenhain `LN … TX TY TZ` mit TCPM, Sinumerik `TRAORI` mit `A3= B3= C3=`, Fanuc `G43.5` mit `I J K`; andere Steuerungen bekommen dieselbe Fläche als 3-Achs-Bahn. Die Simulation zeigt das geneigte Werkzeug, die NC-Prüfung liest die Vektorsätze. Die Ausgabe ist durch Tests geprüft, nicht an einer Steuerung – vor dem ersten Lauf an der Maschine prüfen.
- **5-Achs-Anstellen (3+2)** steht zusätzlich unter MEHRACHSEN.
- **4-Achs-Simulation:** Das Werkzeug bleibt oben, das Teil dreht sich – wie an der Maschine.

## v1.0.0-rc.30 – 2026-11-20

- Wie rc.29, mit Installer für Windows: Der NC-Prüfer der Tests kannte den Text-Parameter von CYCLE800 nicht, deshalb wurde rc.29 für Windows nicht gebaut. Der erzeugte NC-Code ist unverändert.

## v1.0.0-rc.29 – 2026-11-20

### Fertigung
- **Siemens Sinumerik: geschwenkte Bearbeitungsebene mit CYCLE800.** Aufspannungen, die nicht von oben bearbeitet werden, bekommen vor dem ersten Schnitt `CYCLE800(…)` mit den Winkeln der Aufspannung (achsweise X, Y, Z – Modus 57). Vor einem Werkzeugwechsel schaltet `CYCLE800()` die Schwenkebene aus, am Programmende schwenkt die Maschine vorher auf 0 zurück. Einstellbar: Schwenkdatensatz (Name), Freifahren vor dem Schwenken, bevorzugte Schwenkrichtung, oder aus. Bisher kam nur der Hinweis, das Werkstück passend aufzuspannen. Schwenkdatensatz und Freifahren hängen von der Maschine ab – das erste Programm im Einzelsatz prüfen.
- **4-Achs-Simulation vergleicht mit dem Teil:** „Mit Teil vergleichen“ wirkt jetzt auch bei Aufspannungen mit Drehachse: grün auf Maß, blau Rest, rot zu tief – mit dem größten Rest in mm. Das Raster der Simulation ist bei kleinen Teilen feiner (ab 0,05 mm statt 0,25 mm), und Wege kleiner Fräser werden dichter abgetastet.

### KI-Agenten
- **`simulate` und `check_nc_program` melden stehengebliebenes Material bei 4-Achs-Operationen:** `compare` mit Anteil auf Maß / Rest / zu tief und `mostMaterialLeft` (mm). `check_nc_program` rechnet das aus dem geposteten Programm.

## v1.0.0-rc.28 – 2026-11-20

### Konstruktion
- **Messen in jedem Reiter der Konstruktion:** Die Gruppe PRÜFEN (Messen, Schnitt, Zebra, Entformung, Interferenz) steht jetzt auch in MODELL, FLÄCHE, ZUSAMMENBAU, BLECH und SCHWEISSTEILE. Zusätzlich gibt es einen Messen-Knopf in der Ansichtsleiste unten, der immer sichtbar ist (Taste I wie bisher).
- **Profile anklicken auch bei Flicken, Sweep, Auflage und Perforieren:** wie bei Extrusion, Rotation und Prägen werden Bereiche der Skizze im Bild angeklickt; vorher angeklickte Bereiche werden übernommen. Beim Perforieren bekommt jeder gewählte Bereich sein eigenes Lochraster (bisher nur die größte Kontur). Ist noch kein Bereich gewählt, steht ein Hinweis in der Zeitleiste statt eines Fehlers.
- Ein Wechsel der Skizze in diesen Befehlen setzt die Auswahl auf „Ganze Skizze“ zurück.
- **Flächen verschieben (direkte Bearbeitung):** Eine Bohrung, Tasche oder einen Zapfen anklicken und um X/Y/Z versetzen. Das geht auch bei importierten Körpern ohne Verlauf. Mit „Kopie“ bleibt das Original stehen. Der Rauminhalt bleibt beim Verschieben gleich.
- **Bohrungen erkennen:** Runde Bohrungen eines importierten oder aus einem Netz umgewandelten Körpers werden wieder Bohrungsschritte: Durchgangs- und Sacklöcher (flach oder mit Bohrspitze) sowie Senkbohrungen. Gleiche Bohrungen auf einer Fläche teilen sich einen Schritt. Danach lassen sich Durchmesser, Tiefe und Lage ändern. Der Körper bleibt beim Übernehmen unverändert. Maße aus einem Netz (Ø 8,0002) werden auf Hundertstel gerundet. Liegt ein zweiter Körper an derselben Stelle (das ausgeblendete Original), bleibt er unberührt.
- **Teilefamilien aus einer Tabelle:** Varianten als CSV (auch aus Excel: Dezimalkomma, `=`-Formeln) einlesen und speichern. Alle Varianten lassen sich in einem Zug als STEP, STL oder 3MF in eine ZIP-Datei exportieren.
- **Als Link teilen:** Die Konstruktion wird komprimiert in einen Link gepackt, der in der Online-Version direkt aufgeht („Link öffnen …“ im Menü Datei). Es gibt keinen Server und kein Konto: Der Inhalt steht im Link selbst.
- **Lernaufgaben** (Knopf neben der Hilfe): vier kurze Aufgaben (erstes Teil, Parameter und Varianten, erste Fräsbearbeitung, Gelenk und Bewegung). Ein Fenster zeigt den nächsten Schritt, hakt ihn selbst ab und lässt den passenden Knopf blinken.

### Netz → Körper
- **Splitterflächen werden entfernt:** Wo echte Rundungen zwischen die Facetten gesetzt werden, blieben winzige Restflächen stehen (Millionstel mm²). Der große Geometriekern verschmilzt sie jetzt mit ihren Nachbarn. Das Ergebnis wird nur übernommen, wenn der Körper gültig bleibt und sein Rauminhalt gleich ist. Danach werden winzige Kanten zusammengezogen, Restflächen einzeln entfernt und haarfeine Streifen an Ecken durch Vernähen der Nachbarn geschlossen. Platte mit Langloch und rundum verrundeten Kanten: 38 statt 126 Flächen – genau wie das Original, Rauminhalt auf 0,01 mm³ gleich.
- **Hohlkehle am Fuß eines Kegels wird ein echter Torus:** Bisher bekam nur eine Hohlkehle zwischen Zylinder und ebener Fläche (Viertelkreis) eine Ersatzecke; an einem Kegel blieben ihre Facetten stehen. Zapfen mit Kegel und zwei Verrundungen: 7 statt 1303 Flächen (wie das Original), in einem Drittel der Zeit. Der schmale Ring aus Streifen zwischen Hohlkehle und Kegel ist weg: das Kegelwerkzeug reichte bei innen liegenden Rundungen in die falsche Richtung.
- **Bohrspitzen werden echte Kegel – und die Umwandlung hängt nicht mehr:** Bei einem Sackloch mit Bohrspitze lag die Spitze des Kegelwerkzeugs genau auf dem Netzpunkt; der Geometriekern kam davon nicht mehr zurück und die App blieb stehen. Das Werkzeug liegt jetzt 0,1 µm weiter außen. Platte mit Durchgangs-, Senk- und Sackbohrung mit Spitze: 13 Flächen wie das Original, in 5 s.

### 3D-Druck
- **Auf der Bauplatte anordnen:** Alle Teile (auch mehrfach) werden platzsparend auf die Bauplatte gelegt, gedreht und auf Wunsch flach hingelegt. Was nicht auf eine Platte passt, kommt auf die nächste. Die Vorschau zeigt jede Platte, die dann an den Slicer gesendet oder als 3MF gespeichert wird. Plattengröße und Abstand stehen in den Einstellungen.
- **Slicer nicht gefunden:** statt einer halb englischen Meldung steht jetzt, welches Programm fehlt, wo es eingestellt wird (Einstellungen → 3D-Druck) und wo die Datei bereitliegt.

### Baugruppen
- **Bewegungsablauf:** Gelenkbewegungen als Schritte nacheinander oder gleichzeitig (Ziel, Dauer, Anlauf), mit Abspielen und Zeitleiste. Die Kollisionsprüfung meldet jeden Zeitraum, in dem Körper sich durchdringen, mit den beteiligten Körpern und der größten Überschneidung. Das Protokoll lässt sich als CSV speichern. KI-Agenten können einen Ablauf über `motion_study` mit `plan` vorgeben.
- **Explosionsansicht mit Montageanleitung:** Körper werden schrittweise entlang einer Achse herausgezogen, automatisch (das größte Teil bleibt stehen) oder von Hand. Gestrichelte Spuren zeigen die Wege, ein Regler fährt die Explosion. Daraus entsteht eine Montageanleitung mit einem Bild je Schritt, das neue Teil farbig hervorgehoben, als PDF.
- **Große Baugruppen laden schneller:** Musterkopien eines Körpers werden nur einmal vernetzt, alle weiteren Kopien bekommen dasselbe Netz an ihrer Stelle. Bei der Rollenbahn mit 999 Teilen werden 965 Körper so übernommen: Das Vernetzen ist rund 14-mal schneller, die Datei lädt in 13 s statt 18–23 s.
- **Trägheit gedrehter Komponenten:** Die Eigenschaften eines Körpers zeigen die Trägheitsmomente jetzt in der Lage, in der die Komponente steht (gedreht oder von einem Gelenk bewegt), bisher in der konstruierten Lage.
- **Roboter-Export geprüft:** URDF mit yourdfpy, MJCF mit MuJoCo 3 geladen und simuliert, SDF gegen die URDF-Lagen verglichen – Lage jedes Körpers, Massen, Trägheiten, Drehgelenk, Schiebegelenk, Zylinder- und Kugelgelenk als Kette sowie die Kopplung (mimic/equality) stimmen.

### Fertigung
- **4-Achs-Bearbeitung genauer, auch an kleinen Teilen:** Die Radiuskarte des Teils wurde aus dem Rohteilumfang geteilt – bei Ø 5 mm alle 4°, Wände standen dadurch 0,13–0,17 mm zu weit außen. Die Teilung kommt jetzt aus der Toleranz der Operation (Bogen am Rohteil ab 0,02 mm). Jede Zelle der Karte gilt für ihre ganze Breite und kennt auch die Kanten des Modells: Eine scharfe Kante zwischen zwei Abtaststrahlen wurde bisher angeschnitten (Vierkant 3 × 3 mm: 0,05 mm), und zwischen zwei Proben entlang X sank ein Kugelfräser um bis zu 1,4 % seines Radius ein. Vierkant in Ø 4,8: kein Schnitt ins Teil, höchstens 0,012 mm Rest (vorher 0,097 mm).
- **Vorschub mit Drehachse (G-Code-Postprozessoren):** neue Einstellung „wie programmiert“, „umgerechnet (Grad zählen wie mm)“ oder „zeitreziprok (G93)“. Bei „wie programmiert“ weist das Programm darauf hin, dass viele Steuerungen in Sätzen mit X/Y/Z und A Grad wie Millimeter rechnen.
- **GRBL und Drehachse:** Hinweis, dass GRBL 1.1 nur X, Y und Z steuert und für A eine 4-Achs-Variante nötig ist.
- **Vergleich in der Simulation:** Bei Rohteil aus einer vorherigen Aufspannung zählte eine durchgeschnittene Stelle auch dann als „zu tief“, wenn sie nur Tausendstel unter der Teilfläche lag. Jetzt gilt dort dieselbe Toleranz (0,1 mm) wie überall.
- **Spannmittel einfügen:** Schraubstock (Backenbreite, Spanntiefe, Parallelunterlagen), Spannpratzen oder Spannplatte werden passend zum Rohteil der Aufspannung als Körper eingefügt. Werkzeugwege, die ihnen zu nahe kommen, werden gemeldet. Ein Hinweis nennt Backenbreite und Spanntiefe und warnt, wenn das Rohteil über die Backen hinausragt.

### KI-Agenten
- **`set_project` übernimmt eigene Maschinen und Postprozessoren:** `machines` und `posts` wurden stillschweigend verworfen, eine Aufspannung stand danach ohne Maschine da. `get_project` mit `part: "cam"` gibt beide jetzt auch zurück.

### Für Entwickler und Tester
- **4-Achs-Test:** `tools/test-rotary.mjs` (in `npm test`) misst an einem Vierkant und einer abgesetzten Welle, wie weit Kugel- und Schaftfräser vom Teil entfernt bleiben, und prüft die Vorschub-Ausgabe (G93, umgerechnet) samt GRBL-Hinweis.
- **Bohrungen erkennen nach Netz → Körper prüfen:** `tools/check-holefind-mesh.js` vernetzt eine Platte mit Durchgangs-, Sack- und Senkbohrung (auf Wunsch mit Bohrspitze), wandelt sie zurück und sucht die Bohrungen.
- **Klicktest für Gelenk und Gelenkursprung:** `tools/clicktest-joints.js` klickt in der laufenden App echt in die 3D-Ansicht (Bohrung, Zapfen, freie Fläche, gleicher Körper zweimal, Klick ins Leere, Abbrechen) und prüft 18 Punkte. `window.werkfabTest` rechnet dafür Modellpunkte in Bildschirmpunkte um.
- **Desktop-Prüfung:** `tools/desktop-check.mjs` startet die Desktop-App mit leerem Profil und prüft Agenten-Schnittstelle (MCP), Python, Slicer-Übergabe und Vollbild.
- **Netz → Körper prüfen:** `tools/check-mesh2body.js` baut Teile mit bekannten Flächen, vernetzt sie, wandelt sie zurück und vergleicht Flächenzahl, Flächenarten und Rauminhalt mit dem Original.
- **Vorlagen für GitHub-Issues** (Fehler melden, Wunsch), zweisprachig.
- **Prüfliste für die echte Maschine:** `docs/Maschinentest.md` – Senden, Zurückholen, Vergleichen und Werkzeugtabelle an einer Steuerung prüfen, ohne zu zerspanen.

## v1.0.0-rc.27 – 2026-11-20

### Konstruktion
- **Prägen: Profile im Bild anklicken.** Bisher ließen sich die Profile nur über eine Liste mit Häkchen wählen. Jetzt geht es wie bei Extrusion und Rotation: Bereiche der Skizze anklicken (erneut klicken entfernt), „Ganze Skizze“ nimmt alle. Vorher angeklickte Bereiche übernimmt Prägen direkt. Hat die Skizze mehrere Bereiche, startet die Auswahl gleich. Bei Text bleibt es bei der ganzen Skizze. Das gilt auch für Prägen auf einem Zylinder.

## v1.0.0-rc.26 – 2026-11-18

### Konstruktion
- **Versatzebene mit Ziehpfeil:** Eine ausgewählte Versatzebene zeigt in ihrer Mitte einen Pfeil. Zieht man ihn, verschiebt sich die Ebene (in 0,1-mm-Schritten, mit Umschalt in 1-mm-Schritten), und ihr Umriss läuft als Vorschau mit. Direkt neben der Pfeilspitze sitzt ein kleines Eingabefeld für den Abstand. Es nimmt auch negative Werte, Parameter und Formeln an.
- **Weitere Versatzebenen landen nicht mehr übereinander:** Eine neue Versatzebene lag bisher genau auf der vorhandenen (beide 20 mm über XY). Es sah aus, als wäre nichts passiert. Jetzt rückt der vorgeschlagene Abstand weiter (20, 40, 60 mm …), bis die Stelle frei ist. Ist eine Ebene ausgewählt, wird wie bisher von ihr aus versetzt.

### Baugruppen
- **Große Baugruppen: Kollisionsprüfung in Sekunden statt Stunden.** Interferenz, Bewegungsstudie und Anschlag verschnitten bisher jedes Körperpaar. Bei 999 Teilen sind das rund 500 000 Verschneidungen. Jetzt werden nur Paare verschnitten, deren Hüllquader sich berühren. Ein Körper, der an sehr viele andere grenzt (z. B. ein Seitenprofil mit 233 Bohrungen), wird dafür einmal in Stücke zerlegt; jedes Paar verschneidet dann nur das Stück in seiner Nähe (10 ms statt 170 ms). Eine Rollenbahn mit 999 Teilen wird in 37 s vollständig geprüft.
- **Interferenz blockiert das Fenster nicht mehr:** Die Prüfung läuft in Abschnitten, zeigt „… 900 von 1893 Paaren“ und lässt sich abbrechen.
- **„Kontakt prüfen“ bei großen Baugruppen:** Bisher wurde der Abstand jedes Körperpaars gemessen (bei 999 Teilen rund 500 000 Messungen). Ab 40 Körpern werden nur Paare geprüft, die sich auf 5 mm nähern; die übrigen stehen als eine Zeile darüber. Überschneidungen und Berührungen stehen oben. Die Prüfung läuft in Abschnitten mit Fortschritt und „Abbrechen“; 999 Teile brauchen gut eine Minute.
- **Schwerpunkt in der Baugruppe:** Massenschwerpunkt, „Physikalische Eigenschaften“ und die Eigenschaften eines Körpers zeigen den Schwerpunkt dort, wo die Komponente steht (verschoben, gedreht, von einem Gelenk bewegt). Bisher galt die Lage, in der sie konstruiert wurde.
- Interferenz und „Kontakt prüfen“ melden, wenn das Modell noch berechnet wird, statt „braucht mindestens zwei Körper“.
- **Bewegungsstudie prüft nur, was sich bewegt:** Paare aus zwei stillstehenden Teilen ändern sich nicht und werden übersprungen. Mit Kontaktsätzen dauern 25 Stellungen der Rollenbahn 0,8 s, ohne sie 4 s je Stellung.
- **Kontaktsätze wirken jetzt:** Die gewählten Körper wurden gespeichert, beim Bewegen aber nie berücksichtigt. Jetzt prüfen Bewegungsstudie, „Gelenke antreiben“ und der Anschlag nur diese Körper gegeneinander.
- **Anschlag auch für verknüpfte Gelenke:** Folgt ein Gelenk einem anderen (Zahnstange, Zahnrad, Schraube, Nocken) und hat es „Kontakt (Anschlag)“, hält auch das treibende Gelenk an. Bisher fuhren z. B. Pakete auf einer Rollenbahn durch den Endanschlag, wenn man die Rolle drehte.
- **Gelenkgrenzen gelten auch für eingetippte Werte** und für verknüpfte Gelenke. Bisher war nur der Schieberegler begrenzt, 800° bei maximal 720° wurden angenommen.
- **Bewegungsstudie in der Werkzeugleiste** bei Gelenken ohne Grenzen: Sie fährt ±180° bzw. ±100 mm, statt mit ungültigen Werten zu rechnen.
- **Mit Gelenken duplizieren:** Die Kopie behält Name, Werkstoff und Farbe („Paket 6 (Kopie)“ statt „Körper1000“ aus Aluminium). Gelenke anderer Körper, die am Original hängen, werden nicht mehr mitkopiert; bisher hing ihr Kind danach an zwei Eltern.

### KI-Agenten
- `add_joint` und `update_joint` behalten die Art einer Verknüpfung (Zahnrad, Zahnstange, Schraube, Nocken) mit ihren Werten. Bisher wurde jede Verknüpfung zu einer einfachen Übersetzung, auch beim Ändern eines anderen Felds.

## v1.0.0-rc.25 – 2026-11-18

### Konstruktion
- **Bohrungen auf Skizzenpunkten:** Neben Kreisen dienen jetzt auch Skizzenpunkte als Bohrungsmittelpunkte (wie schon beim Dom).
- **Gewählte Kanten und Flächen wandern mit:**
  - Ändert sich ein Maß, findet eine Verrundung, Fase, Schale, Formschräge usw. ihre Kanten und Flächen wieder, auch wenn sie sich verschoben oder vergrößert haben. Gesucht wird nach derselben Art (Ebene, Zylinder …), derselben Richtung und der kleinsten Entfernung.
  - Beispiele: Die Fase am Außendurchmesser eines Flanschs bleibt bei Ø80 → Ø100 erhalten. Die Randverrundung eines Gehäuses bleibt bei 80 → 100 mm Länge erhalten.
  - Lässt sich eine Kante oder Fläche nicht eindeutig wiederfinden, zeigt die Zeitachse einen Hinweis. Bisher fiel sie stillschweigend weg.
- **Kreiskanten lassen sich an jeder Stelle wählen**, nicht nur in ihrer Mitte.
- **Formschräge ohne getroffene Flächen** meldet jetzt einen Fehler, statt nichts zu tun.
- **Verständliche Fehlermeldungen:** Scheitert eine Verrundung, Fase, Formschräge oder Schale im Geometriekern, steht dort jetzt, woran es meist liegt, statt „[object WebAssembly.Exception]“.

### Fertigung
- **Endhöhe „Skizzenebene“:** Die Endhöhe einer Operation lässt sich ab der Ebene ihrer Skizze angeben, z. B. 10 mm darunter. Das passt für Skizzen, die nur die Kontur zeigen und selbst keine Tiefe haben.
- **Planfräser im Beispiel:** Der Schaftfräser Ø12 der Beispielbibliothek hatte die seitliche Zustellung 6 statt 0,5 × Ø. Planfräsen fuhr deshalb Bahnen 72 mm auseinander und ließ fast alles stehen. Gespeicherte Bibliotheken werden beim Öffnen korrigiert.

### KI-Agenten
- **„depth“ bei 2D-Operationen wirkt:** Tasche, Kontur, Nut usw. schneiden jetzt so tief unter die Skizzenebene, wie „depth“ angibt. Bisher blieb es ohne Wirkung, und die Tasche wurde nur auf der Skizzenebene gefahren.
- **Hinweise im Modell:** get_model gibt jetzt auch die Hinweise der Features aus (z. B. verlorene Kanten).
- **Bilder richtig eingepasst:**
  - screenshot und simulate warten das Ende der Kamerafahrt ab. Bei verborgenem Fenster war das Teil sonst angeschnitten.
  - Das Simulationsbild zeigt das Rohteil mittig, auch beim Drehen. Die Verschiebung über dem Simulationsfenster fließt nicht mehr ins Bild ein.
- **set_params** nimmt auch „value“ statt „expr“. Fehlt beides, gibt es einen Fehler. Bisher wurde wörtlich „undefined“ als Formel gespeichert.
- **add_operation** übernimmt Felder auch, wenn sie neben „fields“ statt darin stehen. Bisher wurden sie stillschweigend ignoriert.
- **Experimenteller Rust-Kern:** Bohrungen auch auf Skizzenpunkten.

## v1.0.0-rc.24 – 2026-11-18

### Oberfläche
- **Werkzeugleiste mit der Maus anpassen:**
  - Befehle mit gedrückter Maustaste an eine andere Stelle ziehen, auch in eine andere Gruppe desselben Reiters. Eine blaue Linie zeigt, wo der Befehl landet.
  - Unterkante der Leiste ziehen ändert die Höhe der Leiste und damit die Größe der Symbole.
  - Der Griff unten rechts ändert Höhe und Breite der Befehle zugleich.
  - Den rechten Rand einer Gruppe ziehen: Die Gruppe zeigt mehr oder weniger Befehle.
  - Alles bleibt gespeichert. Ein Doppelklick auf den Griff unten rechts setzt die Leiste des Arbeitsbereichs zurück.

### Skizze
- **Abrunden und Fase am Mittelpunkt-Rechteck:** Bisher ging das nicht, sobald die Mitte des Rechtecks festgelegt war (z. B. auf dem Ursprung). Jetzt wird das Rechteck zum Linienzug, und eine Konstruktionsdiagonale hält die Mitte an ihrem Platz. So macht es auch die übliche CAD-Darstellung des Mittelpunkt-Rechtecks.
- **Abrunden und Fase zwischen zwei Linien oder Bögen, die sich kreuzen oder nicht ganz treffen:**
  - Mit Abrunden oder Fase erst die eine, dann die andere Linie oder den Bogen anklicken, dann den Wert eingeben.
  - Beide werden bis zu ihrem Schnittpunkt gestutzt bzw. verlängert, ein Bogen entlang seines Kreises. Dann wird die Ecke dort abgerundet bzw. gefast.
  - Schneiden sich Linie und Bogen oder zwei Bögen zweimal, gilt der Schnittpunkt, der den beiden Klickstellen am nächsten liegt.
  - Es bleibt jeweils das Stück, auf das geklickt wurde. Beim Überfahren der zweiten Linie zeigt eine Vorschau den neuen Verlauf.
  - Parallele Linien und mittlere Stücke eines Linienzugs werden mit einer Meldung abgelehnt. Esc bricht nach der ersten Linie ab.
- **Exakte Bögen in Konturen aus einzelnen Linien:** Eine geschlossene Kontur aus einzelnen Linien und Bögen (oder einem Linienzug mit Abrundungen) ergab bisher angenäherte Bögen. Jetzt hat der Körper dort echte Zylinderflächen.
- **Abrunden und Fase am Polygon:** Die Ecken von Sechsecken und anderen Polygonen lassen sich jetzt abrunden und fasen. Das Polygon bleibt regelmäßig: Die Ecken liegen auf einem Konstruktionskreis, alle Seiten sind gleich lang, und Mitte und Radius bleiben erhalten.

## v1.0.0-rc.23 – 2026-11-18

### Konstruktion
- **Profile anklicken bei Extrusion und Rotation:** Hat eine Skizze mehrere Bereiche, wählt man die gewünschten Bereiche im Modell per Klick, statt die ganze Skizze zu nehmen. Zum Beispiel ergeben zwei überlappende Kreise drei Bereiche: zwei Monde und die Linse. Ein Kreis im Rechteck ergibt zwei Bereiche: den Ring und die Scheibe.
  - Die Bereiche werden exakt aus den Konturen gebildet; Kreisbögen bleiben echte Zylinder.
  - Bereiche, die vor dem Befehl angeklickt wurden (Umschalt/Strg für mehrere), sind sofort gewählt.
  - „Ganze Skizze“ stellt das bisherige Verhalten wieder her.
- **Verrundung und Fase:**
  - Im Fenster steht die Kantenwahl oben, darunter der Radius.
  - Vorher angeklickte Kanten sind schon gewählt.
  - Das Ergebnis erscheint schon während der Auswahl im Modell.
  - Eingabe übernimmt, Esc bricht den ganzen Befehl ab.

### An der Maschine
- **Programm von der Maschine holen und vergleichen:** Im NC-Fenster gibt es jetzt den Knopf „Mit Maschine vergleichen“. Er liest das Programm über LSV2 oder FTP bzw. aus der Netzwerkfreigabe und zeigt die Unterschiede zum frisch erzeugten Programm.
- **Werkzeugtabelle der Maschine lesen:** Die Werkzeugbibliothek liest TOOL.T (TNC 640: `TNC:\table\tool.t`, iTNC 530: `TNC:\TOOL.T`) und vergleicht sie mit der Bibliothek:
  - fehlende Werkzeuge
  - abweichende Radien
  - Länge L + DL

  Die gemessenen Längen lassen sich übernehmen.
- **Neue Verbindungsarten zum Senden:**
  - FTP, z. B. für Sinumerik, Fanuc mit Ethernet und Mazak
  - Netzwerkfreigabe (Ordner)
  - DNC über einen seriellen Geräteserver (RS-232 über TCP) mit Baudrate und XON/XOFF

### Postprozessor (Heidenhain)
- **Taschen mit Inseln und freie Taschen als SL-Zyklus:**
  - CYCL DEF 14 (Konturen), 20 (Konturdaten) und 22 (Räumen)
  - Taschen- und Inselkonturen kommen als Unterprogramme (LBL) nach dem Programmende, mit RL/RR und Kreisbögen als CC/C.
- **Kontur als Konturzug:** Konturen, die kein Rechteck- oder Kreiszapfen sind, gehen mit „Als Steuerungszyklus ausgeben“ als CYCL DEF 25 heraus. Die Radiuskorrektur macht dann die Steuerung.
- **Weitere Zyklen**, jeweils mit dem Schalter „Als Steuerungszyklus ausgeben“:
  - Planfräsen: CYCL DEF 232
  - Bohrfräsen: CYCL DEF 208
  - Gewindefräsen (Innengewinde): CYCL DEF 262

### Fertigung
- **Halterprüfung:** Für jede Operation wird geprüft, ob Halter oder Spindelnase das Material oder ein Spannmittel berühren. Ist das Werkzeug zu kurz ausgespannt, gibt es eine Warnung mit der nötigen Mindest-Ausspannlänge.
- **Einrichteblatt:**
  - Bild der Aufspannung mit Nullpunkt und Spannmitteln
  - eingestellte und mindestens nötige Ausspannlänge je Werkzeug und je Operation
  - in der Desktop-App der Knopf „Als PDF speichern …“

## v1.0.0-rc.22 – 2026-11-17

### Fertigung
- **Mehrere Teile in einer Aufspannung** (Setup → Postprozess): dasselbe Programm für mehrere gleiche Teile, entweder mit Nullpunktverschiebung je Teil (Heidenhain Zyklus 7, Fanuc/LinuxCNC G52, Sinumerik TRANS) oder mit eigenem Nullpunkt je Teil (G54 … G59, G54.1 P, Heidenhain Zyklus 247). Die Reihenfolge ist wählbar: je Werkzeug alle Teile (weniger Werkzeugwechsel) oder Teil für Teil. „Raster …“ legt die Teile in Reihen an. Vor jedem Wechsel fährt das Werkzeug auf die sichere Höhe.
- **Seriennummer gravieren**: In der Operation „Gravieren“ wird jedes `#` im Skizzentext durch eine fortlaufende Nummer ersetzt (`SN-####` → `SN-0007`). Bei mehreren Teilen bekommt jedes Teil seine eigene Nummer; nach dem Ausgeben zählt die Startnummer auf Wunsch weiter.
- **Passungen nach ISO 286** (H7, g6 …): Konturen, Taschen, Bohrfräsen und Kreistaschen fräsen auf Wunsch auf die Mitte der Toleranz. Das Nennmaß kommt bei Kreisen aus der Geometrie.

### Postprozessor (Heidenhain)
- **Bohren, Gewindebohren, Senken: Koordinaten statt Bohrbild.** Jede Bohrung wird jetzt standardmäßig mit ihren eigenen X/Y-Koordinaten ausgegeben. Lochkreis- und Rastermuster (CYCL DEF 220/221, Sinumerik HOLES2/CYCLE801) gibt es nur noch, wenn der neue Schalter „Bohrbild als Musterzyklus“ in der Bohroperation eingeschaltet ist.
- **Nut als Steuerungszyklus:** Auch die Nut-Operation hat jetzt den Schalter „Als Steuerungszyklus ausgeben“. Langlöcher und gerade Nuten gehen dann als CYCL DEF 253 an der Nutmitte heraus; ohne Schalter bleibt es die Bahn mit Koordinaten (wie bei Taschen).
- **Tiefe und Aufmaß als Q-Parameter**: je Operation zwei Q-Parameter am Programmanfang, die über `TOOL CALL … DL+Q… DR+Q…` wirken – an der Maschine eine Zahl ändern statt Sätze suchen.
- **Werkzeug vermessen mit dem Taster (TT)**: `TCH PROBE 481` / `483` direkt nach dem Werkzeugwechsel und auf Wunsch eine Bruchkontrolle nach dem letzten Einsatz eines Werkzeugs.

### NC-Programme
- **An Maschine senden** (Desktop-App, im NC-Fenster „➜ An Maschine senden“, ⚙ für die Verbindung): Das Programm geht über das Netzwerk direkt in eine Heidenhain-Steuerung, iTNC 530 oder TNC 640/620 – über dasselbe Protokoll wie TNCremo (LSV2, Port 19000). Steuerungstyp, Blockgröße und Passwort werden berücksichtigt, ein vorhandenes Programm wird auf Wunsch ersetzt, Fehler der Steuerung erscheinen als Klartext. „Verbindung testen“ zeigt, welche Steuerung antwortet.
- **Programme vergleichen** (Datei → „NC-Programme vergleichen…“ oder „⇄ Vergleichen …“ im NC-Fenster): Sie sehen zwei Programme nebeneinander; geänderte Sätze sind gelb, nur links rot, nur rechts grün. Satznummern, Leerzeichen und Kommentare lassen sich ausblenden, ▲▼ springt zur nächsten Änderung.
- **Werkzeugtabelle für die Steuerung** (Werkzeugbibliothek): Nummer, Länge, Radius, Eckenradius und Schneidenlänge als CSV für WERKZEUG IMPORT (Heidenhain), als tool.tbl (LinuxCNC) und als G10-Programm (Fanuc) bzw. als $TC_DP-Programm (Sinumerik).

### Zeichnung
- **Passungen mit Abmaßen**: Hinter „H7“ an einem Maß stehen die Abmaße, z. B. `Ø25 H7 (+0,021/0)`; das lässt sich je Maß abschalten.
- **Prüfplan**: Eigene Maße und Toleranzrahmen bekommen eine Nummer in einem Kreis. Die Liste mit Nennmaß, Toleranz, Höchst- und Mindestmaß und Feldern für den Istwert gibt es zum Drucken (PDF) und als CSV. Maße ohne eigene Toleranz bekommen die Allgemeintoleranz, die jetzt wählbar ist (ISO 2768 f/m/c/v) und im Schriftfeld steht.

### Fehler behoben
- Einige Texte (Stückliste, Meldungen beim Start) wurden nicht übersetzt.

## v1.0.0-rc.21 – 2026-11-17

### Postprozessor
- **M-Befehle zum Anklicken**: Im Dialog „NC-Programm“ stehen alle M-Befehle, die der gewählte Postprozessor schreiben kann, mit ihrer Bedeutung. Ohne Haken fehlt der Befehl in jedem Satz; „Alle ein“ und „Alle aus“ schalten alle auf einmal. Bei ausgeschalteter Spindel oder ausgeschaltetem Programmende erscheint eine Warnung.
- **Heidenhain M120**: Beim Schlichten steht `M120 LA5` im Satz, in dem die Radiuskorrektur RL/RR beginnt; die Zahl der Sätze ist einstellbar.
- **Heidenhain M128**: Die Werkzeugspitzen-Nachführung kann als `M128` / `M129` statt `FUNCTION TCPM` ausgegeben werden.
- **Heidenhain M13/M14**: Spindel und Kühlmittel auf Wunsch in einem Satz (M3 + M8 als M13, M4 + M8 als M14).
- **Heidenhain Innenkühlung**: Vorgabe jetzt M7 statt M88. Die Beschriftung der M-Befehle richtet sich nach den eingestellten Kühlmittel-Codes.

## v1.0.0-rc.20 – 2026-11-17

### Darstellung
- Beim Drehen schimmerten manchmal Raster und Achsen als Muster durch die Flächen des Teils. Sie werden jetzt als Hintergrund gezeichnet und vom Teil immer verdeckt; der Tiefenbereich der Kamera passt sich dem Zoom an.
- Gewählte Kanten werden als schmale Linie gezeichnet, deren Breite beim Zoomen gleich bleibt (vorher wurden sie beim Hineinzoomen dick).

### Fertigung
- Jede Operation zeigt ihre Werkzeugbahn in einer eigenen Farbe; Rampen sind heller, senkrechtes Eintauchen dunkler. Eilgänge sind nur noch schwach gestrichelt.
- Im Browser steht vor der Bahnlänge ein Farbpunkt mit der Farbe der Bahn.

## v1.0.0-rc.19 – 2026-11-17

### Fehler behoben
- „Fläche löschen“ und „Variable Verrundung“ scheiterten manchmal bei der ersten Berechnung nach dem Laden des großen Geometriekerns („Das Ergebnis konnte nicht geschrieben werden“). Ein fehlgeschlagener Schreibversuch wird jetzt mit einem frischen Schreiber wiederholt.
- Nach dem Laden des großen Geometriekerns wird nur noch ab dem Schritt neu gerechnet, der auf ihn gewartet hat, nicht mehr das ganze Modell.
- „Verbindungsfläche“ und „Regelfläche“ scheiterten, wenn eine gewählte Kante auf zwei Körpern lag (z. B. Fläche und daraus aufgedickter Körper). Die Kante wird jetzt nur einmal genommen.

### Verbessert
- „Trimmen“ und „Fläche teilen“ mit einer Ebene haben jetzt das Feld „Versatz“ – eine eigene Versatzebene ist nicht mehr nötig.
- Konstruktionstestteil: Die Schrift am Bolzen sitzt jetzt unter dem Gewinde statt darauf; das Teil rechnet dadurch deutlich schneller.

## v1.0.0-rc.18 – 2026-11-17

### Neue Konstruktionsschritte
- **Grundformen und Volumen**: Kegel (Radius oben 0 ergibt eine Spitze), Begrenzungskörper, Begrenzungsfüllung (Hohlräume füllen), Gewebe, Ansatz (Dom mit Bohrung und Rippen), Lippe und Nut, Rastverbindung (Haken mit Zunge), Auflage, Körper entfernen, Fläche teilen.
- **Flächen**: Regelfläche, Verbindungsfläche zwischen zwei Kanten, Begrenzungsfläche, Flächenverrundung, Fläche anpassen (an eine Punktwolke), Trimmen aufheben, Verbund aufheben, Normale umkehren, Fläche begradigen.
- **Blech und Schweißteile**: Perforieren (Lochfeld, auch versetzt), Pfadflansch, Umkantung, Rahmenelement aus dem Profilkatalog (Gehrung, stumpf), Endkappe, In Blech umwandeln, Blechregeln, Entfalten und wieder falten, Flachmuster.
- **Punktwolken**: XYZ, TXT, CSV, PTS, ASC und PLY einlesen (bis 500 000 Punkte) und eine Freiformfläche daran anpassen.
- **3D-Skizze**: 3D-Linie, 3D-Bogen, 3D-Spline und 3D-Punkt.

### Prüfen und Analysieren
- **Konstruktion prüfen**, Merkmalsabhängigkeiten und Parametergraph (welcher Schritt auf welchem aufbaut), Körper vergleichen, Krümmung als Farbe, Krümmungskamm, Isokurven.
- **Physikalische Eigenschaften**: Masse, Volumen, Fläche und Massenschwerpunkt; physikalische Materialien mit Dichte, Materialdaten prüfen, Materialbibliothek exportieren.
- **Kunststoffregeln**: Wandstärke, Formschräge, Rippen und Dome je Kunststoff; einem Körper zuweisen.

### Baugruppe
- **Komponenten**: neue Komponente, Komponenten aus Körpern, Konstruktion oder Bauteil einfügen, Komponente positionieren, Position erfassen und zurücksetzen, Starrgruppe, Komponentenfarben, Bauteilgröße ändern.
- **Gelenke**: Gelenk wie gebaut, Gelenkursprung auf einem Körper, Gelenkgrenzen, Gelenke antreiben, mit Gelenken duplizieren, Kontakt und Kontaktsätze.
- **Bewegungsverknüpfungen**: Übersetzung, Zahnrad, Zahnstange und Ritzel, Schraube (Steigung) und Nocken (Exzenter hebt einen Stößel, mit Rast).
- **Zuschnittliste** für Rahmen und Profile.

### Konfigurationen, Parameter, Verlauf
- **Konfigurationstabelle** mit allen Varianten und ihren Parameterwerten.
- **Parameter** als CSV exportieren und importieren, alphabetisch sortieren, Parameter ändern.
- **Verlauf abspielen**, alles neu berechnen, Prüfpunkte festhalten und wiederherstellen, automatische Wiederherstellungspunkte alle 5 bis 30 Minuten.
- **Benannte Ansichten** lassen sich jetzt auch aktualisieren, umbenennen, löschen und auflisten.

### Bedienung und Einstellungen
- Lasso-Auswahl, Darstellungsstile (schattiert, mit Kanten, Drahtmodell), Bodenschatten, Raster, Startansicht, kontinuierlich drehen, SpaceMouse kalibrieren.
- **Neue Einstellungen**: Hintergrundbild, Feinheit der gekrümmten Flächen, Blickrichtung anzeigen, Namen der Ursprungsebenen (XY/XZ/YZ oder Oben/Vorne/Rechts), Dateiname beim Export (`{design}`, `{body}`, `{date}`), letzte Werte in Dialogen merken, Rechtsklick bestätigt, Mausrad ändert Zahlen, OK und Abbrechen oben, nur Registerkarten, Schriftgröße der Bemaßungen, Pfeile am ViewCube umkehren.
- **KI-Agenten**: in den Einstellungen festlegen, ob ein Agent die Konstruktion nur lesen oder auch ändern darf. Flächenkörper melden dem Agenten jetzt eine Fläche statt eines Volumens.

### Fertigung
- **Werkzeugliste am Programmanfang mit der tiefsten Z-Höhe** jedes Werkzeugs (`Zmin`). Kopf und Zeilen der Liste sind Vorlagen im Postprozessor (`toolListHead`, `toolListLine`, Variable `{zmin}`); bei Drehen, geschwenkter Ebene und Rundachse entfällt der Wert.
- **Werkzeugwechsel**: nach dem Wechsel fährt das Werkzeug zuerst in X/Y über den Startpunkt, erst dann in Z – nie mehr senkrecht von der Wechselposition nach unten.
- **Kreisbögen in G18 und G19**: 3D-Schlichtbahnen über Rundungen werden auch in senkrechten Ebenen zu Bögen zusammengefasst statt vieler kurzer Geraden. Die NC-Prüfung kennt die Ebenen und meldet falsche Mittelpunktwörter.
- **Kürzere Schruppprogramme**: das Zittern abgetasteter Bahnen wird beim Schruppen mit Aufmaß bis 15 % des Aufmaßes (höchstens 0,05 mm) ausgedünnt.
- Der Dateiname des NC-Programms kommt aus dem Programmnamen.

### Beispiele
- **Frästestteil**: ein Teil mit allen Frässtrategien; es läuft in der Simulation ohne Kollision durch (Bohren und Gewindebohren kommen erst, wenn die Platte auf Höhe ist, und der Gewindebohrer endet 2 mm über dem Bohrungsgrund).
- **Konstruktionstestteil**: ein Teil mit jedem Konstruktionsschritt – 168 Schritte, 39 Körper.

### Fehler behoben
- Der Rasthaken zeigte in den Körper hinein statt nach oben.
- „Ausschneiden“ brach ab, sobald das Modell einen Flächenkörper enthielt. Außerdem schneidet es Körper, die das Werkzeug nicht berühren, gar nicht erst – das spart bei vielen Körpern Zeit.
- Nach dem Laden des großen Geometriekerns blieb ein Schritt auf „wird geladen“ stehen; das Modell wird jetzt neu gerechnet.
- Die Simulation zeigte „Kollisionen“ in anderen Sprachen falsch zusammengesetzt (z. B. „collisionen“).

## v1.0.0-rc.17 – 2026-11-15

### Python-Skripte und Zusatzmodule
- **Python-Skripte ausführen**: Datei → „Python-Skript ausführen (.py)…“ startet ein Skript mit `run(context)`. Python läuft im Programm selbst (Pyodide, wird beim ersten Start geladen) – nichts muss installiert werden. Ein Lauf ist ein Schritt zum Rückgängigmachen; Fehler stehen mit Zeilennummer im Fenster „Python-Ausgabe“.
- **Kompatibel zur Schnittstelle „adsk“**: Skripte und Zusatzmodule, die für die Python-Schnittstelle von Fusion geschrieben sind, laufen in vielen Fällen ohne Änderung – Skizzen (Linien, Rechtecke, Kreise, Bögen, Polygone, Splines, Ellipsen, Texte), Extrusion (Abstand, symmetrisch, zwei Seiten, durch alles, Verjüngung), Rotation, Bohrung (einfach, Senkung, Flachsenkung), Verrundung, Fase, Schale, Kombinieren, Spiegeln, rechteckiges und kreisförmiges Muster, Konstruktionsebenen und -achsen, Benutzerparameter, Körper mit Flächen, Kanten, Volumen und Begrenzungsrahmen, Export als STEP, IGES und STL. Werte in Zentimetern und Bogenmaß wie im Original.
- **Zusatzmodule mit eigenen Befehlen**: ein Zusatzmodul (Ordner mit .py und .manifest) legt mit `CommandDefinitions` Schaltflächen an; sie erscheinen in der Gruppe ZUSATZMODULE. Ein Klick öffnet den Dialog mit den Eingaben des Befehls (Wert, Zahl, Schieberegler, Haken, Text, Auswahlliste); „OK“ führt ihn aus. Zusatzmodule können beim Öffnen von WerkFab mitstarten.
- **Fenster „Skripte und Zusatzmodule“** (Umschalt+S): Dateien oder ganze Ordner laden, ausführen, starten und stoppen, im eingebauten Editor ändern, zwischen Skript und Zusatzmodul umstellen. Ein Beispielskript und ein Beispiel-Zusatzmodul (Zahnscheibe mit Eingaben) zeigen den Aufbau.

### Netz und 3D-Druck
- **Netz versetzen**: jede Fläche um einen Abstand nach außen oder innen – für Spiel, Aufmaß oder ein Negativ.
- **Aushöhlen**: ein geschlossenes Netz bekommt eine Innenwand in Wandstärke – spart Material und Druckzeit.
- **Neu vernetzen**: gleichmäßige Dreiecke einer gewählten Kantenlänge, gut vor dem Glätten von Scans.
- **Auf Fläche legen**: dreht das Netz so, dass eine ebene Seite auf der Druckplatte liegt (größte, zweitgrößte … Auflagefläche).
- **Überhänge**: rot zeigt, welche Flächen Stützen brauchen; der Grenzwinkel steht in den Einstellungen. In den Eigenschaften eines Netzes stehen Überhangfläche, Auflage auf der Platte und tiefster Punkt.
- **An Slicer senden**: sichtbare Netze und Körper gehen als 3MF (mehrere Teile mit Namen) oder STL an den Slicer – in der Desktop-App direkt an das gewählte Programm, im Browser als Datei.

### Blech
- **Biegeberechnung nach DIN 6935**: statt eines festen K-Faktors rechnet das Blech den Faktor aus Biegeradius und Blechdicke (k = 0,65 + 0,5·lg(r/s), ab r/s = 5 die Mitte). Der berechnete Wert steht in den Eigenschaften und gilt für Abwicklung, Biegetabelle und Prüfungen.
- **Biegetabelle als CSV**: alle Biegungen mit Kante, Winkel, Richtung, Radius, K-Faktor, Biegezugabe, Biegelänge und Presskraft – öffnet sich direkt in der Tabellenkalkulation, für die Abkantpresse.

### Einstellungen
- **Neue Seite „3D-Druck“**: Exportqualität für STL, 3MF und den Slicer (Standard, fein, sehr fein), Dateiformat und Programm für den Slicer, Überhangwinkel, Einheit und Achsrichtung (Y nach oben) beim Einfügen von Netzen.
- **Vorgaben für neue Features**: Bohrungsdurchmesser, Verrundungsradius, Fasenabstand und Wandstärke der Schale.
- **Arbeitsfläche**: Rand beim Einpassen der Ansicht (knapp, normal, großzügig) und eine Anzeige der Bildrate.

### Fertigung
- **NC-Programm gegen das fertige Teil prüfen**: im NC-Fenster gibt es den Haken „Auch gegen das fertige Teil prüfen“. Dann meldet die Prüfung auch Bahnen, die tiefer schneiden als das Modell an dieser Stelle – mit den Zeilen und dem tiefsten Schnitt. Ab Werk aus, weil ein Schnitt, der nicht im Modell steht (Gravur, Eckenfreistich, Tasche nur aus einer Skizze), ebenfalls gemeldet wird; die Wahl bleibt gemerkt.
- **Fasenfräser und Bohrer in der Teilprüfung**: die Prüfung gegen das fertige Teil rechnet jetzt auch Fasen- und Gravurfräser, Senker, Bohrer, Zentrier- und Anbohrer – mit ihrem Kegel (Spitzenwinkel, Spitzendurchmesser), auch in Bohrzyklen. Eine Bohrung, die tiefer geht als im Modell, oder eine Fase, die das Modell nicht hat, wird gemeldet.

### Baugruppe
- **Roboterbeschreibung in drei Formaten**: Datei → „Als Roboterbeschreibung exportieren“ fragt jetzt nach dem Format – URDF (ROS), SDF (Gazebo, mit model.config), MJCF (MuJoCo) oder alle drei in einem Zip. Im MJCF sind die Körper verschachtelt, die Gelenke einer Kette sitzen im bewegten Körper, eine Bewegungsverknüpfung wird zur Gleichung zwischen den Gelenken. Mit einem ROS-Paketnamen stehen die Netze im URDF als package://Name/meshes/….
- **Kollisionsform im Roboter-Export**: wählbar ist, womit ein Körper kollidiert – mit dem vollen Netz, mit seiner konvexen Hülle (ein eigenes Netz mit wenigen Dreiecken, das in der Simulation schnell rechnet, aber Taschen und Bohrungen füllt) oder mit dem Quader um den Körper. Die Ansicht behält das volle Netz.

### KI-Agenten
- **Baugruppen bauen und bewegen**: ein Agent kann Körper positionieren, Gelenke anlegen (starr, Dreh-, Schiebe-, zylindrisch, planar, Kugel – mit Ursprung, Achse auch als freie Richtung, Grenzen und Bewegungsverknüpfung), sie ändern, bewegen und löschen. Die Baugruppe kommt mit dem Platz jedes Körpers in der jetzigen Stellung und den Körperpaaren zurück, die ineinanderlaufen (mit dem gemeinsamen Volumen). Gelenke, die einen Ring bilden würden, werden abgelehnt.
- **Roboterbeschreibung für Agenten**: URDF, SDF und MJCF als Text, die Netze auf Wunsch dazu; die Kollisionsform ist wählbar.
- **Bewegungsstudie für Agenten**: ein Gelenk (oder alle, die sich selbst bewegen) wird in gleichen Schritten durch seinen Bereich gefahren; zurück kommen die Stellungen, in denen Körper ineinanderlaufen, mit den Körperpaaren und dem gemeinsamen Volumen, dazu die erste und die tiefste Kollision. Der Entwurf bleibt unverändert.

## v1.0.0-rc.16 – 2026-11-15

### Skizze
- **Fase zwischen Linie und Bogen**: das Skizzenwerkzeug „Fase“ arbeitet jetzt auch dort, wo eine Linie auf einen Bogen trifft oder zwei Bögen zusammenstoßen. Beide Kurven werden um den Abstand gekürzt (am Bogen entlang des Bogens gemessen), eine Linie verbindet die Enden. Die Vorschau zeigt sie schon beim Überfahren der Ecke.
- **Rundung und Fase am Bogen ändern oder entfernen**: wer mit „Abrunden“ oder „Fase“ eine solche Rundung oder Fase selbst anklickt, bekommt ihren Wert vorgeschlagen und kann ihn ändern, aus der Fase eine Rundung machen (und umgekehrt) oder mit 0 die ursprüngliche Ecke wiederherstellen – beide Kurven laufen wieder bis zum Schnittpunkt.
- **Fase mit Abstand und Winkel**: neben „2; 3“ für zwei Abstände nimmt das Werkzeug „Fase“ jetzt auch „2; 30°“ – ein Abstand und der Winkel gegen die Kante, auf der er liegt. Ist der Abstand ein Parameter, bleibt die Fase als Formel an ihm hängen.

### KI-Agenten
- **Simulation als Bild**: ein Agent kann die Abtragssimulation eines Setups laufen lassen (bis zum Ende oder zu einem Anteil der Laufzeit) und bekommt ein Bild des Rohteils zurück, dazu die Kollisionen (Eilgang im Material, Schaft, Halter) und den Vergleich mit dem Teil: Anteil auf Maß, Restmaterial, zu tief geschnitten und der tiefste Schnitt ins Teil in Millimetern. Damit erkennt er auch eine Bahn, die ins fertige Teil schneidet.
- **Setups löschen**: Setups lassen sich samt ihren Operationen entfernen; das letzte Setup bleibt.
- **Prüfung gegen das fertige Teil**: die Programmprüfung für Agenten meldet jetzt auch Bahnen, die tiefer schneiden als das Modell an dieser Stelle – mit den Zeilen und dem tiefsten Schnitt in Millimetern. Geprüft werden Schaft-, Plan-, Kugel- und Torusfräser in 3-Achs-Bewegungen; seitlich ab etwa einer Rasterzelle (0,3 mm, bei großen Teilen mehr). Ein Schnitt, der nicht im Modell steht (Gravur, Eckenfreistich, Tasche nur aus einer Skizze), wird ebenfalls gemeldet – die Prüfung lässt sich dafür abschalten.

### Baugruppe
- **URDF-Export**: Datei → „Als URDF exportieren“ schreibt die Baugruppe als Roboterbeschreibung in ein Zip – jeder sichtbare Körper ein Glied mit Netz (STL, in Metern), Farbe, Masse, Schwerpunkt und Trägheit aus dem Werkstoff, jedes Gelenk ein Gelenk mit Achse und Grenzen. Dreh- und Schiebegelenke gehen direkt über, zylindrische, planare und Kugelgelenke als Kette aus Dreh- und Schiebegelenken; eine Bewegungsverknüpfung wird zu „mimic“. Die Stellung beim Export ist die Nullstellung. Körper ohne Werkstoff zählen als Aluminium; die Netze sind über relative Pfade eingebunden.

## v1.0.0-rc.15 – 2026-11-15

### Skizze
- **Abrunden zwischen Linie und Bogen**: das Skizzenwerkzeug „Abrunden“ arbeitet jetzt auch dort, wo eine Linie auf einen Bogen trifft oder zwei Bögen zusammenstoßen. Beide Kurven werden bis zum Berührpunkt gekürzt, ein neuer Bogen verbindet sie tangential und bekommt sein Radiusmaß. Die Vorschau zeigt ihn schon beim Überfahren der Ecke.
- **Formeln in Rundung und Fase**: wer als Radius oder Fasenabstand einen Parameter eingibt („r1“, „wand/2“), behält die Formel – ändert sich der Parameter, ändern sich die Ecken mit. Das gilt im Werkzeug und in den Feldern R und F der Punktliste. Bisher wurde nur die Zahl gemerkt, und Formeln anderer Ecken derselben Kontur gingen beim nächsten Abrunden verloren.

### Bauteilkatalog
- **Profile**: neu im Katalog – I-Träger IPE (80 bis 600) und IPN (80 bis 400, Flansche 14 % geneigt), Breitflanschträger HEA und HEB (100 bis 600), U-Stahl UPN (50 bis 300, geneigte Flansche) und UPE (80 bis 400, parallele Flansche), T-Stahl (EN 10055), gleich- und ungleichschenkliger Winkelstahl (EN 10056-1), Flachstahl (EN 10058) und Vierkantstahl (EN 10059), jeweils auf beliebige Länge. Die Querschnitte tragen die Rundungen und Neigungen der Norm; ihre Flächen stimmen mit den Tabellenwerten auf unter 1 % überein. 40 Familien mit 924 Größen insgesamt.

### KI-Agenten
- **Fertigung für Agenten**: ein verbundener Agent (und das Befehlsskript) kann jetzt auch fertigen – Setups, Werkzeuge und Operationen lesen (mit Bahnlänge, Laufzeit oder dem Grund des Fehlers), Werkzeuge anlegen, Operationen anlegen, ändern und löschen, das Setup anpassen und das NC-Programm eines Setups mit dem gewählten Postprozessor ausgeben, ein weiteres Setup anlegen (etwa das gewendete Teil) und das Programm prüfen lassen: Halter und Schaft gegen das verbliebene Rohteil und die Spannmittel, Eilgänge durchs Material, Verfahrwege und Grenzen der Maschine – mit den Zeilen, in denen etwas gefunden wurde. Eine Operation entsteht mit den Vorgaben, die auch die App wählt. Jedes NC-Programm bleibt ein Entwurf, der vor dem ersten Schnitt zu prüfen ist.

### Blech
- **Schlitze am gebogenen Blech**: „Schlitze als Skizze“ und „Schlitze schneiden“ arbeiten jetzt auch an Blechen mit Biegelinien – die Schlitze stehen dort, wo die Zungen nach dem Biegen wirklich stehen, auch an Laschen, die an einer Biegelinie geteilt sind.

## v1.0.0-rc.14 – 2026-11-15

### Bauteilkatalog
- **Bauteilkatalog**: neuer Befehl (Reiter VOLUMENKÖRPER, Gruppe EINFÜGEN). Alle Normteile in einem Fenster – nach Art geordnet, jede Familie mit gezeichneter Ansicht, daneben die Tabelle ihrer Größen mit den Richtmaßen. Die Suche findet nach Name, Norm oder Maß („Senkschraube“, „ISO 4762“, „M8“, „6204“, „80x40“). „Weiter: einfügen …“ führt zum gewohnten Einfügen – an Bohrungen, auf einer Fläche oder am Ursprung.
- **Rohre und Profile**: neu im Katalog – Rundrohr (EN 10220 / ISO 4200, Ø 10,2 bis 219,1 mm mit den Vorzugswanddicken), Quadrat- und Rechteckrohr (EN 10219, mit den Eckradien der Norm) und Rundstahl (EN 10060), jeweils auf beliebige Länge zugeschnitten. 29 Familien mit 522 Größen insgesamt. Es sind Nennmaße; nicht jede Paarung führt jeder Händler.

### KI-Agenten
- **KI-Agenten verbinden**: die Desktop-App öffnet auf Wunsch einen Anschluss für KI-Agenten nach dem Model Context Protocol (MCP) – Voreinstellungen → KI-Agenten. Dort stehen Adresse, Schlüssel, der fertige Befehl für Claude Code und der JSON-Eintrag für andere Programme. Der Agent arbeitet am geöffneten Entwurf: Zeitachse lesen und ändern, Parameter setzen, Körper mit Volumen, Abmessungen und Fehlern abfragen, Normteile aus dem Katalog einfügen, ein Bild der Ansicht holen, STEP oder STL ausgeben, Schritte zurücknehmen. Der Anschluss ist ab Werk aus, hört nur auf diesem Rechner (127.0.0.1), verlangt den Schlüssel und weist Webseiten ab; auf Dateien, Einstellungen und andere Entwürfe hat ein Agent keinen Zugriff.
- **Befehlsskript**: Datei → „Befehlsskript ausführen (.json)“ spielt dieselben Befehle aus einer Datei ab – auch im Browser. Schlägt ein Schritt fehl, werden alle zurückgenommen.

### Konstruktion
- **Konfigurationen**: im Parameter-Fenster lassen sich die Werte aller Parameter unter einem Namen merken („kurz“, „lang“) und mit einem Klick wieder anwenden – ein Entwurf, mehrere Varianten.
- **glTF-Export**: Datei → „Als glTF exportieren (.glb)“ gibt die sichtbaren Körper mit Namen, Farben und Oberfläche aus (in Metern, Y oben) – für Betrachter, Renderer und Webseiten.

### Blech
- **Gerollter Rand**: „Körper → Blech“ erkennt jetzt auch Ränder, die frei enden – eingerollte Kanten und offene Wulste bis 350°. Winkel und Radius werden aus der Rundung gelesen, die gestreckte Länge kommt in den Zuschnitt, das Blech rollt den Rand wieder ein.
- **Radius je Biegelinie**: jede Biegelinie hat im Blech-Fenster ein Feld R für ihren eigenen Innenradius (leer = der des Blechs).
- **Schlitze gleich schneiden**: bei der Laschen-Schlitz-Verbindung lässt sich ein Körper wählen – „Schlitze schneiden“ legt die Skizze an und schneidet die Schlitze so tief in diesen Körper, wie die Zungen lang sind.
- **Zungen an gebogenen Kanten**: auch Laschen an Bogen- und Kreiskanten (Rand einer runden Platte) bekommen Zungen; die Schlitze dazu sind um die Wölbung der Zunge breiter.
- **Körper → Blech mit Säumen**: Säume (180°) werden erkannt und als Biegung mit eigenem Radius übernommen, ebenso gerundete Wände zwischen zwei ebenen Wänden. Jede Biegung behält ihren Radius – Biegelinien können dafür einen eigenen Innenradius tragen.

### Bedienung
- **Update-Suche beim Start**: das Programm sucht gleich nach dem Start (statt nach 8 Sekunden) nach einer neuen Version und sagt in der Statuszeile, dass es gesucht hat und ob es aktuell ist. Neu in den Voreinstellungen: „Updates automatisch laden“ – eine gefundene Version wird ohne Nachfrage im Hintergrund geladen und beim Beenden installiert (installierte Windows-App, Linux-AppImage). „Nach Updates suchen“ schaltet die Suche wie bisher ganz ab.
- **Symbolgrößen**: „Klein“ und „Groß“ zeichnen die Linien auf ganzen Pixeln (Groß jetzt 36 statt 28 Pixel – genau das Anderthalbfache).

## v1.0.0-rc.13 – 2026-11-14

### Blech
- **Laschen-Schlitz-Verbindung**: „+ Zungen“ an einer Lasche setzt Zungen an ihr freies Ende – Anzahl, Breite und Länge einstellbar, gleichmäßig verteilt, im Körper und in der Abwicklung. „Schlitze als Skizze“ legt die passenden Schlitze dort an, wo die Zungen stehen (je Ebene eine Skizze, ringsum um das einstellbare Spiel größer) – darin den Umriss des Gegenstücks zeichnen, die Schlitze werden Ausschnitte.
- **Körper → Blech**: neuer Befehl im Reiter BLECH. Ein Körper gleicher Dicke – gezeichnet, extrudiert oder aus einer STEP-Datei – wird als Blech übernommen: Blechdicke, ebene Wände und die Biegungen dazwischen (Winkel und Innenradius, rund oder scharfkantig) werden aus seinen Flächen erkannt. Ergebnis ist ein änderbares Blech mit Biegelinien, die Abwicklung als Skizze oder als DXF; Bohrungen bleiben Kreise. Zur Kontrolle nennt die Meldung das Volumen des Blechs im Verhältnis zum Körper.
- Biegelinien dürfen jetzt auch scharfkantig sein (Biegeradius 0).
- **Saum**: an jeder Lasche gibt es „+ Saum offen“ (Spalt eine Blechdicke) und „+ Saum geschlossen“ (flach zugedrückt) – der Rand wird um 180° auf sich selbst zurückgelegt, mit − 180° auf die andere Seite. Abwicklung, Biegetabelle und Körper rechnen den Saum mit.
- **Biegeradius je Biegung**: jede Lasche und jede Lasche an Lasche kann einen eigenen Innenradius bekommen (Feld R; leer = der des Blechs). Zugabe, Zuschnitt und Biegetabelle nehmen den Radius der jeweiligen Biegung.
- **Eigene Blechregeln**: Blechdicke, Biegeradius und K-Faktor der eigenen Werkstatt lassen sich unter einem Namen speichern („Als Blechregel speichern“) und stehen danach – mit ★ – bei jedem Blech und im Mantel-Dialog in der Liste, auch in anderen Projekten auf dem Rechner. Löschen an derselben Stelle.
- **Mantel (Rohr / Kegel)**: neuer Befehl im Reiter BLECH. Aus Durchmesser unten und oben (außen, innen oder Blechmitte gemessen), Höhe, Blechdicke, K-Faktor und Nahtspalt entstehen der gerollte Körper mit offener Naht und die Abwicklung – beim Rohr ein Rechteck in gestreckter Länge, beim Kegelstumpf ein Ringstück – als Skizze oder DXF. Die Meldung nennt Zuschnitt, Radien, Öffnungswinkel und Mantellinie.
- **Übergang (eckig auf rund)**: neuer Befehl im Reiter BLECH. Aus Rechteck, Durchmesser, Höhe und Blechdicke entstehen der Körper – jede Seite ein ebenes Dreieck, jede Ecke ein Stück eines schiefen Kegels – und die Abwicklung im Dreiecksverfahren mit den Kantlinien von jeder Ecke zum Kreis (1 bis 24 Kantungen je Ecke), als Skizze oder DXF. Die Naht liegt in der Mitte einer Seite. Der Kreis darf außermittig sitzen (Versatz in X und Y, schiefes Übergangsstück), und mit einem Nahtspalt ist die Naht im Körper offen.
- **Kröpfung**: „+ Kröpfung“ an einer Lasche setzt zwei Biegungen gegeneinander (− 45° / + 45°) – der Rand läuft parallel versetzt weiter.
- Hinweise beim Prüfen: geschlossener Saum (zwei Hübe, Rissgefahr außen) und Saum kürzer als 4 × Blechdicke.

### Netz → Körper
- **Verrundungen auf Gehrung ohne Splitter**: für die Facetten solcher Verrundungen steht zuerst eine ebene Sehnenfläche ein, die wahre Zylinderfläche kommt in einem Schritt darauf – alle mit demselben Übermaß. Platte mit Langloch und rundum verrundeten Kanten: danach genau die Flächen des Originals – 10 Ebenen, 12 Zylinder, 4 Ringflächen (vorher 16 Ebenen und 18 Zylinderstücke) – in etwa 3 statt 18 Sekunden; Quader mit vier verrundeten Kanten in einer halben statt zwei Sekunden. Kommt die wahre Fläche nicht zustande, wird ohne Sehnenfläche wie bisher gerechnet.

- Gehrungsebenen, die aus den Ecken des Netzes ermittelt werden, übernehmen dessen Rundungsrauschen nicht mehr (Neigungen von wenigen Millionsteln gelten als keine) – die mikrometergroßen Restflächen an solchen Ecken entfallen.

### Bedienung
- **Vollbild**: neue Schaltfläche in der Kopfleiste und die Taste F11 schalten das Programm auf den ganzen Bildschirm und zurück – im Desktop-Programm das Fenster, im Browser die Seite.
- **Schärfere Symbole**: die Werkzeugsymbole werden 1 : 1 auf dem Pixelraster gezeichnet (24 statt 22 Pixel), mit dünneren Linien und spitzen Ecken, ohne weichen Schatten; die Flächen sind einfarbig mit dunkler Kante statt mit Verlauf. Die Schaltflächen der Kopfleiste (Rückgängig, Suche, Hell/Dunkel, Hilfe, Einstellungen) sind gezeichnete Symbole statt Schriftzeichen, die Beschriftung des Ansichtswürfels ist viermal so fein aufgelöst.
- **Meldungen bleiben lesbar**: die Statuszeile bleibt je nach Länge des Textes 5 bis 20 Sekunden stehen – lange Meldungen mit Maßen verschwinden nicht mehr, bevor man sie gelesen hat.

## v1.0.0-rc.12 – 2026-11-14

### Normteile
- **Länge passend zur Einschraubtiefe**: bei „Schraube auf Fläche“ mit Gewindebohrung im untersten Teil schlägt das Programm auf Wunsch die Länge vor – die nächste Länge der Reihe, mit der die Schraube etwa einen Gewindedurchmesser tief im Gewinde sitzt (Richtwert für Stahl), nie länger, als das Teil dick ist. Kopf, Senkung und Scheibe unter dem Kopf sind eingerechnet.

### Netz → Körper
- **Verrundungen auf Gehrung**: rundum verrundete Kanten eines Quaders (und alle Verrundungen, die schräg aneinander enden) werden echte Zylinderflächen – der Quader mit vier verrundeten Kanten hat danach genau die Flächen des Originals.
- **Auslauf ohne Stufe**: eine erkannte Verrundung beginnt genau an der Kante der Nachbarfläche; die haarfeinen Reststreifen daneben entfallen. Zwei Verrundungen an der gerundeten Platte, die vorher facettiert blieben, werden jetzt erkannt.
- **Kegel und Zylinder mit ungleich geteilten Ringen** (so liefern Netze Dreh- und Senkformen meist): eine flache Nut steht für die Facetten ein, die wahre Fläche kommt in einem Schritt darauf – Sekunden statt Minuten.
- **Kegel und Ring im selben Stück**: die Verrundung zwischen Kegel und ebener Fläche oder Zylinder wird als Ringfläche erkannt, ebenso ein Halbrund, das in einen Kegel übergeht – auch mit Knick.
- **Verrundungen mit ungleich geteilten Enden**: wo das Netz eine Verrundung an beiden Enden verschieden teilt (Dreiecke im Zickzack – häufig zwischen zwei Gehrungen), wird sie jetzt ebenfalls ein Zylinderstück. Platte mit Langloch und rundum verrundeten Kanten: 16 statt 122 Ebenen; rundum verrundete flache Platte: 18 statt 42.
- Verrundungen laufen auch in Flächen ohne Stufe aus, in die mehrere Verrundungen münden (Deckfläche mit Innen- und Außenkanten).
- **Ring mit Knick in einen Kegel**: die Ersatzzone wird im Ganzen ausgeschnitten und das exakte Ringstück eingesetzt – statt rund 170 Restflächen bleiben zwei winzige, und es geht doppelt so schnell.
- Grenze: an Gehrungsecken ungleich geteilter Verrundungen bleiben einzelne Splitter unter 0,001 mm²; Rauminhalt und Hauptflächen stimmen.

## v1.0.0-rc.11 – 2026-11-14

### Normteile
- **Gewinde**: Schrauben, Gewindestifte, Gewindestangen und Muttern tragen ihr Gewinde – wahlweise als Kennzeichnung (der Körper bleibt glatt, die Zeichnung zeigt das Gewinde), ausmodelliert (der Gewindegang wird wirklich geschnitten) oder als glatter Zylinder. Die Bohrung einer Mutter hat jetzt den Kerndurchmesser.
- **Sieben weitere Reihen** (zusammen 25): Zylinderschraube mit niedrigem Kopf (DIN 7984), Hutmutter (DIN 1587), Scheibe kleine Reihe (ISO 7092), Kegelstift (ISO 2339), Spannstift (ISO 8752), Passfeder Form B (DIN 6885), Wellendichtring (DIN 3760).
- Der Körper eines Normteils heißt wie das Teil („ISO 4762 M6×20“) – im Browser und in der Stückliste.
- Behoben: in Bohrungen von Blechteilen ließ sich kein Normteil einsetzen (siehe Blech).
- **Verschraubung in einem Zug**: zur Schraube kommen auf Wunsch Scheibe unter dem Kopf, Mutter auf der Gegenseite und Scheibe unter der Mutter – ein Klick auf die Bohrung setzt alles, ein Schritt im Verlauf. Die Klemmdicke ist die Länge der Bohrung, auch durch mehrere Teile, wenn ihre Bohrungen fluchten und aneinanderstoßen.
- **Größe und Länge als Vorschlag**: die Gewindegröße richtet sich auf Wunsch nach der Bohrung, die Länge nach der Klemmdicke – mit Mutter die kürzeste Vorzugslänge, bei der die Schraube zwei Gewindegänge übersteht. Ist die gewählte Schraube zu kurz, sagt es die Statuszeile.
- **Schraube auf eine Fläche – die Bohrung entsteht mit**: neue Position „Fläche anklicken“. An jedem Klickpunkt auf einer ebenen Fläche entsteht die Durchgangsbohrung für die Schraube (ISO 273, Reihe mittel; M3 … M24) durch alle Teile, die dort aufeinanderliegen, und die Schraube sitzt gleich darin – mit Scheiben und Mutter, wenn gewählt. Senkschrauben bekommen die 90°-Senkung, Zylinderschrauben auf Wunsch eine Senkbohrung (DIN 974-1, Reihe 1) so tief wie der Kopf. Ein Schritt im Verlauf; Bohrung und Schraube bleiben danach änderbar.
- **Gewindebohrung im untersten Teil**: ohne Mutter endet die Durchgangsbohrung auf Wunsch dort, wo das unterste Teil beginnt; dort entsteht das Kernloch mit Gewinde – drei Gewindegänge tiefer, als die Schraube reicht, oder durch das ganze Teil. Ein einzelnes Teil bekommt das Gewinde von der Fläche an. Die Statuszeile nennt die Einschraubtiefe und warnt, wenn sie kleiner ist als der Gewindedurchmesser.

### Blech
- **Runde Bohrungen, Langlöcher und runde Ecken sind echte Zylinderflächen** (vorher Vielecke): Bohrungen in Blechteilen werden als Bohrungen erkannt – für Normteile, Bohrbearbeitungen, Durchmessermaße und Mittellinien. Auch die Biegungen gerader Laschen sind echte Zylinder; ein Blechteil hat damit einen Bruchteil der Flächen (Platte mit vier Laschen: 48 statt 156).
- **Prägungen mit schräger Wand**: Wandschräge 0 … 60° je Prägung, für eckige und runde Konturen; das Blech behält seine Dicke.
- **Schneidprogramm**: Haltestege (Anzahl je Umriss und Breite – der Strahl setzt dort aus, der Fräser hebt auf halbe Blechdicke), Kiemenschlitze werden mitgeschnitten, Vorlagen für die Steuerung (allgemein M3/M5, GRBL-Laser, LinuxCNC QtPlasmaC, M7/M9 oder eigene Befehle für Ein und Aus).
- Geprüft: geschlossene Ecken bleiben geschlossen, wenn eine Lasche an einer Biegelinie geteilt wird.
- **Laschen an gebogenen Kanten sind echte Ringflächen**: die Biegung um eine runde Kante ist eine Fläche statt rund 30 Kegelstreifen – glatter in der Ansicht, kleiner im STEP, sauber wählbar.
- **Schneidprogramm – Vorschau**: vor dem Speichern zeigt ein Bild je Tafel die Bahn – Schnitte, Anschnitte mit Einstichpunkt, Eilgänge, Haltestege und die Reihenfolge der Konturen; dazu Schnittlänge, Zahl der Einstiche und Haltestege, Ersparnis und ungefähre Dauer.
- **Haltestege auch in Ausschnitten**: Ausschnitte ab einem wählbaren Umfang bekommen Stege, damit große Abfallstücke nicht kippen.
- **Gemeinsame Schnittkanten**: liegen zwei Zuschnitte genau eine Schnittfuge auseinander, wird die gemeinsame Kante nur einmal geschnitten (Laser: Strahl aus und Eilgang; Fräser: abheben und neu eintauchen).
- Der Anschnitt liegt nie in einem Nachbarteil: fehlt freier Abfall neben einer Kontur, wird auf der Kontur eingestochen.
- **Eckfreischnitte mit glatten Wänden**: der Freischnitt an einer Ecke zwischen zwei Laschen ist ein glatter Schnitt statt einer Treppe aus sechs Stufen – eckige Freischnitte mit ebenen Wänden und echten Bögen, runde mit glatten Freiformflächen. Das gilt auch für Ecken, die kein rechter Winkel sind (Dreieck, Parallelogramm, Vieleck).

### Netz
- **Netz → Körper: Kegel in einem Stück**: Kegel, Kegelstümpfe und Spitzen, wie sie ein CAD-Programm vernetzt (mehrere Ringe mit verschiedener Teilung, dazwischen ebene Streifen, eine Spitze), werden eine einzige Kegelfläche – ein Kegelstumpf kommt mit 3 statt 65 Flächen an, ein Kegel mit Spitze mit 2 statt 80. Sehr fein vernetzte runde Flächen hängen beim Erkennen jetzt zusammen.
- **Netz → Körper: Verrundungen um runde Kanten als echte Ringflächen**: Viertel- und Teilringe an Scheiben, Taschenböden und Platten mit runden Ecken werden erkannt (auch mit schräger Achse) und kommen als Torus in den Körper; der Rauminhalt stimmt bis auf die Vernetzung. Die Meldung nennt ihre Zahl.
- **Kugelkuppen rund hundertmal schneller**: Kuppen, Mulden und Kugelenden entstehen in Zehntelsekunden statt in 10 bis 20 Sekunden – erst vertreten wenige große Facetten die vielen kleinen, dann kommt die echte Fläche dazu.
- Behoben: Facettenreihen einer Verrundung wurden als viele kurze Zylinderstücke gelesen.
- **Ringflächen zur Achse hin sind echte Flächen**: der verrundete Rand einer Bohrung oder Senkung und die Hohlkehle am Fuß eines Zapfens kommen als Torus in den Körper (Viertelring, Ringradius mindestens das 1,6-Fache des Rundungsradius).
- **Volle Ringe**: ein O-Ring oder Torus als ganzes Netz wird erkannt – auch schräg im Raum – und als exakter Ring ausgegeben.
- **Verrundungen um runde Kanten 5- bis 50-mal schneller**: eine scharfe Ecke vertritt die Verrundung, bis die echte Fläche geschnitten ist – eine Scheibe mit verrundeter Kante braucht unter einer Sekunde statt 12, ein Zapfen mit Hohlkehle rund 2 statt 85 Sekunden.
- **Halbrunde Kanten und Teilringe**: auch Ringflächen, die kein Viertelkreis sind (halbrunder Rand einer Scheibe, rundum verrundete Platte mit runden Ecken), gehen den schnellen Weg – ein halbrunder Rand in unter einer Sekunde, eine rundum verrundete Platte mit 8 Ring- und 12 Zylinderflächen.
- Behoben: bei fein vernetzten Ringen wurden Streifen quer über den Ring als kurze Zylinderstücke gelesen – der Ring blieb unerkannt und die Umwandlung dauerte sehr lange. Ein Ring, an den ein Kegel anschließt, wird jetzt erkannt.
- **Sicherheitsnetz**: der geschriebene STEP-Körper wird zurückgelesen und mit dem Netz verglichen; stimmt der Rauminhalt nicht, wird ohne Ringflächen oder zuletzt mit den Facetten ausgegeben – nie ein kaputter Körper.
- Behoben: der Rauminhalt mancher Ringflächen wurde falsch geschätzt (die Fläche blieb dann facettiert); gerade Verrundungen, die in eine Eckverrundung übergehen, konnten den Körper zerstören.

## v1.0.0-rc.10 – 2026-11-14

### Normteile
- **Normteil einfügen**: statt einer einzelnen Schraube ein Katalog mit 18 Reihen – Zylinder-, Sechskant-, Senk- und Linsenkopfschrauben, Gewindestifte und Gewindestangen (ISO 4762, 4017, 10642, 7380, 4026, DIN 976), Muttern (ISO 4032, 4035, 10511), Scheiben und Federringe (ISO 7089, 7093, DIN 127), Zylinderstifte und Passfedern (ISO 2338, DIN 6885), Sicherungsringe für Wellen und Bohrungen (DIN 471, 472), Rillenkugellager (DIN 625) und O-Ringe (ISO 3601). Größe und Länge aus der Normreihe; das Teil kommt als eigener Körper mit der Normbezeichnung als Namen („ISO 4762 M6×20“) in die Stückliste.
- Einsetzen am Ursprung oder durch Anklicken von Bohrungen – mehrere nacheinander; Schrauben sitzen in der Bohrung, Muttern und Scheiben darauf, Stifte und Lager mittig darin.
- Gewinde sind als glatte Zylinder dargestellt; die Maße sind Richtmaße der Norm ohne Toleranzen.

### Blech
- **Schachtelplan als Schneidprogramm**: neben Skizze, Körper und DXF gibt „Schachteln“ je Tafel ein NC-Programm aus – für Laser, Plasma, Wasserstrahl oder Fräse. Die Bahn läuft um die halbe Schnittfuge (beim Fräsen den halben Fräser) neben dem Umriss im Abfall, Ausschnitte kommen vor dem Umriss ihres Teils, das nächstliegende Teil folgt, jede Kontur beginnt mit einem Anschnitt aus dem Abfall. Beim Fräsen in mehreren Zustellungen bis unter das Blech. Die Meldung nennt Schnittlänge, Einstiche und die ungefähre Zeit. Das Programm ist vor dem Einsatz an der Maschine oder in einem NC-Simulator zu prüfen.
- **Laschen an Biegelinien**: läuft eine Lasche über eine Biegelinie hinweg, wird sie dort von selbst geteilt und freigestellt – im gebogenen Teil, in der Abwicklung und im DXF.
- **Kiemen**: eine Linie in der Platte wird zum Lüftungsschlitz mit hochgezogener Haube (Tiefe und Höhe, nach oben oder unten, Öffnung links oder rechts der Linie). Der Schlitz liegt in der Abwicklung und zählt zur Schnittlänge.
- **Prägungen**: ein geschlossenes Profil in der Platte wird um eine Höhe hoch- oder tiefgestellt statt ausgeschnitten; das Blech behält seine Dicke.
- **Senkprägungen**: der Rand einer runden Bohrung wird kegelig eingezogen, damit ein Senkkopf bündig sitzt.
- Neue Hinweise: Prägung zu hoch oder zu schmal für die Blechdicke, Senkprägung zu tief, Kieme zu nah am Rand.
- **Biegung an einer Skizzenlinie**: eine gerade Linie der Skizze (auch eine Hilfslinie) quer durch die Platte wird zur Biegelinie. Die Skizze ist dort der Zuschnitt, die Linie die Mitte der Biegezone; das größte Stück bleibt liegen, alles jenseits der Linie schwenkt mit seinen Laschen, Ausschnitten und Formelementen mit. Mehrere Linien ergeben U-, Z- und Stufenprofile. Die Biegungen stehen als L1, L2 … in der Biegetabelle und in der Abwicklung.
- **Sicken**: eine Linie in der Platte wird zur Versteifungsrippe – Breite und Höhe, nach oben oder unten, im Querschnitt und an den Enden rund; das Blech behält seine Dicke.
- **Durchzüge**: der Rand einer runden Bohrung wird zu einem Kragen hochgezogen (etwa für ein Gewinde). Der Durchmesser der Skizze ist der fertige Innendurchmesser, im Zuschnitt liegt die kleinere Vorbohrung; die Aufweitung wird gemeldet.
- Sicken und Durchzüge erscheinen als dünner Umriss in der Abwicklung und im DXF auf der Ebene UMFORMUNG. Neue Hinweise: Lasche kreuzt eine Biegelinie, Ausschnitt neben der Biegelinie, Sicke oder Durchzug zu nah am Rand.
- **Gehrung zwischen gebogener und gerader Kante**: mit „Ecke: Geschlossen“ läuft auch eine Lasche an einer gebogenen Kante an einer echten Ecke bis zur Gehrung – im gebogenen Teil und in der Abwicklung (dort ohne Eckfreistellung).
- **Laschenmaß**: die Laschenlänge gilt wahlweise für den geraden Teil (wie bisher), als Außenmaß ab Außenfläche der Platte oder als Innenmaß. Der gerade Teil wird aus Biegeradius, Blechdicke und Winkel zurückgerechnet.
- **Presskraft in der Biegetabelle**: Richtwert je Biegung für freies Biegen (Gesenkweite nach Blechdicke, Zugfestigkeit nach Werkstoff), dazu der kürzeste Schenkel für dieses Gesenk und die größte Biegung.
- **Ineinander schachteln**: die Zuschnitte werden in die Lücken und Buchten ihrer Nachbarn und in deren Ausschnitte gelegt (bis zu vier Lagen, ohne 90°-Drehen um 180° gewendet). Der Abstand wird nie unterschritten. Liegt der Plan in Reihen nicht schlechter, bleibt es bei den Reihen; der Haken „Ineinander schachteln“ im Dialog schaltet es ab.
- **Laschen laufen um runde Ecken**: geht eine gebogene Kante ohne Knick in ihre Nachbarkante über und haben beide eine Lasche mit gleichem Biegewinkel, entfällt der Freischnitt – Wannen mit runden Ecken und Langloch-Formen bekommen eine durchgehende Wand, der Zuschnitt ist ein Stück.
- **Ausschnitte in Laschen an gebogenen Kanten**: Bohrungen, Fenster und Konturen aus einer Skizze werden auch im runden Rand geschnitten und erscheinen in der Abwicklung (Lage entlang des Bogens).
- **Laschen an gebogenen Kanten**: Bögen und Kreise in der Grundskizze werden als eine Kante angeboten („Kante 3 (Bogen R40, 62,8 mm)“, „Kante 1 (Kreis R30)“). Die Lasche läuft als echte Drehfläche um den Bogen – nach außen wie nach innen gewölbt, auch rundum (Deckel, Napf). Die Abwicklung zeigt den Ring mit gebogener Biegelinie, die Biegetabelle die Bogenlänge.
- **Prüfung für gebogene Laschen**: meldet, um wie viel Prozent der Rand beim Umformen gestaucht (Faltengefahr) oder gestreckt (Rissgefahr) wird – ab 15 % als Warnung.
- **Schachteln**: die Zuschnitte aller Blechteile (mit Stückzahl) werden auf Tafeln verteilt – Abstand, Drehen um 90°, mehrere Tafeln, Ausnutzung in Prozent. Ergebnis als Skizze, als flache Körper in Blechdicke (in der Fertigung mit 2D-Kontur ausschneiden) oder als DXF (Tafelrand auf Ebene TAFEL).
- **Freie Konturen in Laschen**: „Kontur aus Skizze“ schneidet die geschlossenen Profile einer Skizze aus einer Lasche (X entlang der Kante, Y in die Lasche hinein, Nullpunkt verschiebbar) – im gebogenen Teil, in der Abwicklung, in Zeichnung und DXF; die Prüfungen (Abstand zur Biegung, Überstand) gelten auch dafür.
- **Ausschnitte**: weitere geschlossene Profile in der Blech-Skizze (Fenster, Löcher) werden aus der Platte geschnitten – im gebogenen Teil, in der Abwicklung, im DXF und in der Skizze der Abwicklung. Die größte Kontur ist die Platte.
- **Bohrungen und Fenster in Laschen**: je Lasche (auch in Laschen an Laschen) mit Lage entlang der Kante, Abstand von der Biegung und Größe – sie sitzen im gebogenen Teil an der richtigen Stelle und wandern in die Abwicklung, das DXF und die Zeichnung. Hinweis, wenn sie zu nah an der Biegung liegen oder über die Lasche hinausragen.
- **Teillaschen**: je Lasche „Abstand Anfang / Ende“ – die Lasche sitzt nur auf einem Stück der Kante. Eine Ecke neben einer Teillasche bleibt offen.
- **Blechregeln**: Vorgaben für Stahl, Edelstahl und Aluminium setzen Dicke, Biegeradius und K-Faktor gemeinsam.
- **Prüfung beim Konstruieren**: Hinweise bei zu kleinem Biegeradius, zu kurzer Lasche, Ausschnitt zu nah an der Biegung, ungewöhnlichem K-Faktor und wenn sich die Abwicklung überlappt.
- Abwicklung zeigt zusätzlich Fläche, Schnittlänge (für Laser/Wasserstrahl), Zahl der Ausschnitte und Masse.
- **Abwicklung in der Zeichnung**: eigene verschiebbare Ansicht mit Umriss, Biegelinien (B1 …), Gesamtmaßen, Biegetabelle (in allen Sprachen) und der Lage jeder Biegelinie als Koordinatenmaß von der linken unteren Ecke des Zuschnitts.
- DXF der Abwicklung: Biegelinien liegen auf der Ebene BIEGUNG, der Umriss auf Ebene 0.
- Reiter BLECH: Abwicklung, DXF, Als Skizze und Zeichnung direkt in der Werkzeugleiste.

### Netz
- **Netz → Körper erkennt Kegel aus CAD-Exporten**: Fasen, Senkungen und Kegelstümpfe, die ein CAD-Programm zwischen zwei Eckenringen frei in Dreiecke teilt (ohne gleich breite Streifen), werden echte Kegelflächen – auch mit Zwischenringen und als Teil eines Rings. Eine gefaste Platte mit runden Ecken kommt mit 26 statt 206 Flächen an; eine Senkung wird nicht mehr für eine Kugel gehalten.
- **Netz → Körper aufgeräumt und schneller**: jede ebene Fläche des Netzes kommt als eine Fläche in den Körper statt als viele Dreiecke, runde Flächen werden zuerst in einem schnellen Durchgang eingesetzt. Typische Teile sind 2,5- bis 6-mal schneller umgewandelt.
- **Netz → Körper erkennt Kegelsegmente**: die Fase um eine runde Ecke (ein Viertelkegel) und andere Teile eines Kegelrings werden echte Kegelflächen, auch mehrere in einem Zug um das Teil.
- **Netz → Körper erkennt Kugelausschnitte**: eine flache Kuppe auf einer dünnen Platte oder eine Kugelkalotte, bei der die ganze Kugel nicht ins Teil passt, wird eine echte Kugelfläche. Die Kugel wird durch die echten Eckpunkte der Facetten gelegt, nicht durch Schnittpunkte.
- **Netz → Körper erkennt Kegel und Kugeln**: Senkungen, Kegelspitzen, Kegelstümpfe und kegelige Bohrungen werden echte Kegelflächen, Kugeln, Kugelkuppen und kugelige Mulden echte Kugelflächen. Die Meldung nennt die Anzahl.
- **Nadeldreiecke werden vor dem Umwandeln geschlossen**: hauchdünne Dreiecke aus dem Verrechnen von Netzen ließen bisher Lücken, an denen das Erkennen runder Flächen still scheiterte.
- **Netz → Körper erkennt auch Verrundungen, Hohlkehlen und Teilzylinder**: Facettenbögen um eine Achse (ab drei gleichmäßigen Streifen) werden echte Zylinderflächen – nach außen wie nach innen gewölbt.
- **Boolesch für große Netze**: gerechnet wird nur dort, wo sich die beiden Netze begegnen können; der Rest wird vorher abgetrennt und danach wieder angesetzt. Ein Netz mit 130 000 Dreiecken und ein kleiner Eingriff brauchen etwa eine Sekunde (vorher abgelehnt). Nähte mit fast zusammenfallenden Punkten werden zuverlässiger geschlossen.
- Ebenenschnitt mit Deckel: ein Umriss in einem anderen bleibt ein Loch (ein geschnittenes Rohr bekommt einen Ring statt einer Scheibe).
- **Netz → Körper**: ein geschlossenes Netz wird ein Volumenkörper (Flächen in einer Ebene werden zusammengefasst) – danach sind Verrundung, Ausschneiden und 2D-Bearbeitung möglich.
- **Runde Bohrungen und Zapfen werden echte Zylinder**: „Netz → Körper“ erkennt Facettenringe um eine Achse und ersetzt sie durch Zylinderflächen (Bohrungserkennung, Durchmessermaße und Mittellinien funktionieren danach). Der Durchmesser weicht dabei um 0,2 µm vom Netz ab.
- **Boolesch für Netze**: zwei geschlossene Netze wirklich vereinigen, voneinander abziehen oder die Schnittmenge bilden; die Schnittkanten werden neu vernetzt, das Ergebnis bleibt geschlossen.
- Spiegeln mit Original entfernt die Trennwand auf der Spiegelebene.
- **Körper → Netz**: ein Volumenkörper wird als Dreiecksnetz übernommen.
- **Schnitt als Skizze**: die Schnittkontur eines Netzes mit einer Ebene wird eine Skizze (auch direkt aus dem Ebenenschnitt).
- Neue Netz-Befehle: **Spiegeln** (auf Wunsch mit Original – zwei Hälften werden ein geschlossenes Teil), **Vereinen** (zwei Netzkörper zu einem), **Verfeinern** (Kanten über einer Länge teilen, Form bleibt gleich).
- **3MF und PLY einfügen**, **OBJ und 3MF speichern** (neben STL).

### Sprachen
- **Arabisch und Hebräisch** mit gespiegelter Oberfläche (von rechts nach links); Zahlen, Einheiten, NC-Code und Eingabefelder bleiben von links nach rechts. Zusammen 28 Sprachen. Maschinell übersetzt, noch nicht von Muttersprachlern geprüft.
- Gespiegelte Oberfläche nachgebessert: NC-Code in der Vorschau des Postprozessor-Editors läuft von links nach rechts, das Kontextmenü öffnet zur Leserichtung, gekürzte Namen im Browser zeigen ihren Anfang. Schnittdaten in der Werkzeugbibliothek zeigen Zahl vor Einheit; die Beschriftung „Format ({text})“ im Postprozessor-Editor ist übersetzt.
- Meldungen mit vorangestelltem ⚠ (Fehler einer Operation, Hinweise des Postprozessors) werden jetzt in allen Sprachen übersetzt.

- **Lücke in allen Sprachen geschlossen**: rund 50 Wörter, die auf Deutsch und Englisch gleich lauten (Name, Operation, Material, Position, Standard, Browser …), waren nie übersetzt und sind es jetzt in allen 26 Fremdsprachen; die Ausrichtung des Setups im Browser („Oben“) wird ebenfalls übersetzt.
- **Gespiegelte Oberfläche durchgesehen** (Konstruktion, Fertigung, Eigenschaften, Einstellungen, Werkzeugbibliothek, Simulation, Zeichnung): Werte mit Einheiten bleiben lesbar („30 mm“), Eingabefelder richten sich nach ihrem Inhalt.

### Fertigung (Drehen)
- **Tasche Mantelfläche (C-Achse)**: geschlossene Konturen einer Skizze, die längs zur Drehachse liegt, werden auf den Umfang gewickelt und von innen nach außen geräumt (Zylinder-Interpolation), Inseln bleiben stehen. Der Fräser taucht auf einer Rampe entlang des innersten Rings ein (Rampenwinkel einstellbar, Vorgabe 3°) oder wahlweise gerade.
- **Simulation trägt angetriebene radiale Schnitte wirklich ab**: Tasche und Kontur auf der Mantelfläche, Passfedernuten und Querbohrungen erscheinen mit ihrer Tiefe im Rohteil (vorher nur als dunkle Fläche auf der Oberfläche); auch die Rampe ist zu sehen. Dasselbe gilt für Kontur und Tasche auf der Planfläche und für axiale Bohrungen: der Bereich über dem tiefsten dieser Schnitte wird von der Stirnseite her als Höhenfeld gezeichnet. Schlüsselflächen bleiben Schnittebenen.
- **„Vergleich“ auch beim Drehen**: das simulierte Teil wird mit dem Modell verglichen – grün = auf Maß, blau = Restmaterial, rot = zu tief, mit Anteilen und größter Abweichung. Außengewinde, die nur die Gewindeoperation kennt, zählen nicht als „zu tief“. Die Bohrung (innen) wird nicht verglichen.
- **Y-Achse statt Polar-Interpolation** (Postprozessor-Einstellung): Schlüsselflächen, Konturen und Taschen auf der Planfläche fahren mit feststehendem Teil in X und Y; was über den Y-Verfahrweg hinausgeht, bleibt bei der Polar-Interpolation. Neue Vorlagen „Y-Achse ein/aus“ (dort die C-Klemmung der Maschine eintragen) – für Fanuc und LinuxCNC (G17 / G18) und Okuma (G138 / G136). Die Codes sind nicht an Maschinen erprobt: vor dem ersten Lauf mit dem Maschinenhandbuch vergleichen.

### Zeichnung
- **Toleranzzusätze im Toleranzrahmen**: (M), (L), (P), (F), (E) hinter Wert oder Bezug werden als Buchstabe im Kreis gezeichnet, z. B. Ø0,05(M) A(M).

### Dokumentation
- Bilder und Demo-Animation der README mit dem neuen Aussehen neu aufgenommen.

## v1.0.0-rc.9 – 2026-11-13

### Aussehen
- **Neue Seite „Aussehen“ in den Einstellungen** mit allem, was die Oberfläche anpasst:
  - **Zehn Designs** zur Auswahl: Standard (hell/dunkel), Graphit, Mitternacht, Wald, Glut, Papier, Schiefer, Minze sowie hoher Kontrast in dunkel und hell.
  - **Akzentfarbe** als Farbfelder (acht Farben) oder als frei gewählte eigene Farbe.
  - **Symbole in der Akzentfarbe** (kräftiger als bisher), wahlweise neutral grau oder in einer eigenen Farbe; Größe klein, normal, groß.
  - **Dichte** (kompakt, normal, luftig), **Ecken** (eckig, leicht gerundet, rund), **Schrift** (acht Systemschriften), **Deckkraft der Fenster** (60–100 %, mit Weichzeichner dahinter).
  - **Farbsehschwäche**: Statusfarben ohne Rot gegen Grün.
  - **Eigenes Design**: fünf Farben frei wählen (Hintergrund, Fenster, Schrift, Linien, Titelleiste), alles Übrige wird daraus gemischt; Design samt Farben, Symbolen, Form und Schrift **als Datei speichern und laden**.
- **Schrift auf der Akzentfarbe** passt sich an: dunkel auf heller, weiß auf dunkler Akzentfarbe (behebt schlecht lesbare „OK“-Knöpfe im dunklen Farbschema). Alle Designs sind auf Kontrast durchgesehen.
- **Ansicht nach der Skizze**: alles einpassen, zurück zur Ansicht vor der Skizze oder Ansicht behalten.
- **Kantenglättung** ein/aus und **Bodenschatten** unter dem Modell (Einstellungen → Grafik); **Koordinaten am Mauszeiger** in der Skizze.
- **Neues Programmsymbol in 3D**: das W als gefrästes Werkstück mit Schaftfräser am Ende der Bahn (Quelle `icons/icon.svg`, erzeugt mit `tools/make-icon.cjs`).
- **Symbole der Werkzeugleiste mit Licht und Schatten**: Körper sind wie das Programmsymbol von oben links beleuchtet und in der Akzentfarbe gehalten.
- **Akzentfarbe wählbar** (Blau, Türkis, Grün, Orange, Violett, Rot) – Auswahl, Schaltflächen und Symbole folgen ihr.
- **Größe der Oberfläche** von 80 % bis 150 %.
- **Profile**: alle Einstellungen unter einem Namen speichern und wieder anwenden (z. B. Laptop, großer Bildschirm, Vorführung).
- **Skizze: Fang aussetzen**, solange Alt (oder Strg) gedrückt ist.
- **Dreizehn weitere Sprachen**: Tschechisch, Dänisch, Finnisch, Norwegisch, Ukrainisch, Kroatisch, Bosnisch, Serbisch, Georgisch, Lettisch, Malaiisch, Galicisch und britisches Englisch, dazu wieder Russisch – zusammen 26. Maschinell übersetzt, noch nicht von Muttersprachlern geprüft. Das englische Wörterbuch ist jetzt durchgehend amerikanisch geschrieben, „English (UK)“ britisch.

### Sprachen und Steuerung
- **Neun weitere Sprachen**: Französisch, Spanisch, Italienisch, Portugiesisch (Brasilien), Niederländisch, Polnisch, Türkisch, Japanisch und Koreanisch. Maschinell übersetzt und noch von keinem Muttersprachler geprüft; was einer Sprache fehlt, erscheint auf Englisch. Die Sprachwahl hat den Eintrag „System“ (Sprache des Browsers oder Betriebssystems).
- **Ansicht über die Tastatur**: Strg+1 … 6 für die Ansichten von vorne, hinten, links, rechts, oben, unten, Strg+7 isometrisch, Strg+8 senkrecht auf die gewählte Skizze oder Ebene; Pfeiltasten drehen um 15° (mit Umschalt um 90°), Strg + Pfeiltasten verschieben, Bild↑ / Bild↓ und + / − zoomen.
- **Weitere Tasten**: Strg+O öffnen, Strg+Umschalt+S speichern unter, F2 benennt die Auswahl um. In der Skizze: O Versatz, P Projizieren (Polygon jetzt G, Langloch U).
- **Navigation**: Drehen um die Mitte der Ansicht, den Ursprung oder den Punkt unter dem Mauszeiger; Doppelklick mit der mittleren Taste passt ein oder geht zur Ausgangsansicht; Zoomgeschwindigkeit, Verschieben umkehren, Ansichtswechsel ohne oder mit schnellerer Animation.
- **Touchpad**: eigene Belegung (Umschalt + bewegen verschiebt, Alt + bewegen dreht, ohne Maustaste) und „Scrollen mit zwei Fingern verschiebt“.
- **Skizze endet erst beim zweiten Esc** (abschaltbar unter Einstellungen → Konstruktion): Ein Esc zu viel schließt die Skizze nicht mehr.
- Behoben: Beim Umschalten auf den eingeschränkten Orbit aus einer Ansicht genau von oben oder unten verschwand das Modell.

### Hinweise bei Schritten ohne Wirkung
- **Muster und Spiegelungen**: Hinweis, wenn Kopien eines Schnitts keinen Körper treffen oder Kopien einer Verbindung den Körper nicht berühren.
- **Verbindung ohne Berührung**: Hinweis, wenn eine Extrusion (oder ein anderes Feature) mit „Verbinden“ den Körper nicht berührt und ein loses Stück hinterlässt.
- **Außengewinde im vollen Material**: Warnung an der Gewindefräs-Operation, wenn um den Zapfen noch Rohmaterial steht, mit dem Knopf „Kontur zum Freifräsen davor anlegen“. Der Gewindefräser taucht jetzt 1 mm neben dem Nenndurchmesser ein statt einen Fräserdurchmesser entfernt.
- **Zeichnung**: Außengewinde bekommen den Gewindeabschluss als breite Linie; in Schnittansichten entfallen weggeschnittene Bolzen, und aufgeschnittene Gewindebohrungen, die die Draufsicht nicht benennt, tragen ihre Gewindebezeichnung.

### Konstruktion
- **Hinweis bei Bohrungen, die seitlich aus dem Körper ragen**, und bei Schnitten (Extrusion, Rotation …), die keinen Körper treffen. Bohrungen, die eine vorhandene Bohrung aufweiten, gelten nicht als „außerhalb“.
- **Zeichnung: Gewinde im Schnitt** – aufgeschnittene Gewindebohrungen mit dünnen Volllinien am Nenndurchmesser und breitem Gewindeabschluss; Mittelkreuze in der Draufsicht auch für Bohrungen ohne eigenen Kreis.
- **Warnung bei Bohrungen außerhalb des Körpers**: Liegen Bohrungen (auch einzelne eines Bohrbilds) neben dem Körper, zeigt die Bohrung einen gelben Hinweis in der Zeitachse und in den Eigenschaften.
- **Flächenauswahl für alle Verrundungen und Fasen**: auch bei veränderlichem Radius (mit Stützpunkten, durchlaufend ringsum) und bei Fasen mit zwei Abständen oder Winkel – dort wird der erste Abstand auf der gewählten Fläche gemessen.
- **Bohrbild in der Bohrung**: Raster oder Lochkreis direkt im Bohrungs-Werkzeug; Gewinde und Bohrungserkennung kennen die zusätzlichen Bohrungen.
- **Verrundung und Fase über Flächen**: Eine gewählte Fläche steht für alle Kanten ringsum.
- **Fase mit zwei Abständen oder mit Abstand und Winkel**, mit „Seiten tauschen“; tangential anschließende Kanten laufen mit.
- **Ausrichten nach Kanten**: gerade Kanten kommen deckungsgleich aufeinander, Kreiskanten (Bohrung und Zapfen) werden mittig zueinander gelegt.
- **Rechteck-Muster entlang Konstruktionsachsen**: Musterrichtungen dürfen schräg im Raum liegen.

### Oberfläche und Dokumentation
- Fenster- und Feldüberschriften in Großbuchstaben erscheinen jetzt auch auf Englisch und Chinesisch übersetzt.
- README mit den Neuerungen seit RC7 und zwei neuen Bildern (Bohrungen erkennen, Bild nachzeichnen); alle Bilder neu aufgenommen.

### Fertigung
- **Gewindefräsen in mehreren Zustellungen**: Die Gewindetiefe wird in Schritten gefräst, die jeweils etwa gleich viel abnehmen; auf Wunsch mit Leerdurchgang am Ende.
- **Restmaterial-Schlichten („Ecke“) fährt Wände nur so hoch ab, wie dort Material steht** – im Test 13 statt 16 Minuten.
- **Einrichteblatt in der Sprache der Oberfläche** (Deutsch, Englisch, Chinesisch) samt Datum; die CSV-Werkzeugliste nutzt außerhalb des Deutschen Komma und Dezimalpunkt.
- **Behoben: Außengewinde an Zapfen** wurde nur bis zum Nenndurchmesser gefräst (es entstand kein Gewinde); der Fräser geht jetzt bis zum Kerndurchmesser.
- **Simulationsvergleich kennt Gewinde**: Gewindefräsen in Bohrungen und an Zapfen gilt nicht mehr als „zu tief“.
- **Werkzeugliste als CSV** im Einrichteblatt (Semikolon und Dezimalkomma, mit Einsatzzeit und Operationen je Werkzeug).
- **Einrichteblatt** zeigt manuelle NC-Sätze (Programmhalte hervorgehoben und gezählt), Bahnmuster, Eckenfreistiche, Zustellungen und Notizen in einer Spalte „Hinweis“.

## v1.0.0-rc.8 – 2026-11-11

### Fertigung
- **Wirbelfräsen (trochoidal)** für Nuten: Das Werkzeug fräst in Kreisen, deren Mitte entlang der Nut wandert, und ist nie über die volle Breite im Eingriff. Für Langlöcher und – mit Angabe der Nutbreite – für offene Linien.
- **Tauchschruppen**: senkrechte Tauchgänge Reihe für Reihe bis auf das Modell plus Aufmaß, mit kurzem Abheben von der Wand vor dem Rückzug. Für lange Werkzeuge und tiefe Kavitäten.
- **Bohrungen erkennen**: findet alle Bohrungen entlang der Werkzeugachse, gruppiert sie nach Durchmesser und Art (Durchgang, Sackloch, Senkung, Gewinde) und legt Anbohren, Bohren, Gewindebohren und Senkungen in einem Zug an. Fehlende Werkzeuge werden mit Schnittdaten angelegt.
- **Manuelle NC**: Kommentar, Programmhalt (M0), wahlweiser Halt (M1), Verweilzeit, Meldung für den Bediener oder eigener NC-Code zwischen den Operationen. Nach einem Programmhalt schaltet die nächste Operation Spindel und Kühlmittel wieder ein.
- **Bahnmuster**: Die fertige Bahn einer Operation wird linear (Reihen und Spalten), kreisförmig oder gespiegelt wiederholt. Bohrzyklen und Bohrbilder bleiben erhalten; im Spiegelbild wechselt die Radiuskorrektur die Seite.
- **Torusfräser mit echter Form**: Die 3D-Strategien rechnen den Eckenradius mit (bisher wie ein Schaftfräser, also unnötig weit weg von Schrägen und Rundungen). Simulation, Kollisionsprüfung und der kürzeste sichere Weg kennen die Form ebenfalls; das Aufmaß wirkt senkrecht zur Fläche.
- **Tauchschruppen kennt die vorigen Operationen**: Wo schon gefräst ist, wird nicht mehr getaucht, und jeder Tauchgang beginnt erst am verbliebenen Material (abschaltbar).
- **Gewindefräsen aus der Bohrungserkennung**: Für Gewindebohrungen lässt sich statt Gewindebohren auch Gewindefräsen wählen.
- **Eckenfreistich (Dogbone / T-Bone)** an 2D-Tasche und 2D-Kontur: An jeder scharfen Innenecke fährt der Fräser kurz in die Ecke und zurück, damit ein eckiges Gegenstück hineinpasst.
- **Restmaterial gegen ein Referenzwerkzeug aus der Liste** (Strategie „Ecke“): Es zählt die Form des vorigen Werkzeugs, zum Beispiel was ein Torusfräser in den Hohlkehlen stehen lässt.
- **Außengewinde fräsen aus der Bohrungserkennung**: Zapfen mit Gewinde werden erkannt und bekommen eine Operation „Gewindefräsen außen“.
- **Wirbelfräsen als Kreisbögen im NC-Programm**: Die Kreise sind jetzt fein genug, dass der Postprozessor Bögen ausgibt (im Test 724 statt 5168 Sätze).
- **Bohrungen anfasen** aus der Bohrungserkennung: eine Fase um die Mündung jeder Bohrung, mit dem Fasenfräser.
- **Werkzeugwechsel sparen**: ordnet die Operationen eines Setups so, dass gleiche Werkzeuge zusammenrücken – ohne Operationen zu überholen, die an derselben Stelle arbeiten; manuelle NC und Antasten bleiben, wo sie sind.
- **Vorschubanpassung in Ecken**: langsamerer Vorschub vor und nach scharfen Richtungswechseln (Winkel, Strecke und Prozentwert einstellbar).

### Skizze
- **Bild nachzeichnen**: Aus einem Bild (PNG, JPG, WebP, GIF, BMP, SVG) werden Kurven – wahlweise Konturen außen und innen, nur Außenkonturen, nur Innenkonturen oder die Mittellinie der Striche. Mit Vorschau, Schwellwert, Invertieren, Genauigkeit und Glätten. Das Ergebnis kommt in die offene Skizze (oder als neue Skizze) und lässt sich als SVG oder DXF speichern; das Bild kann als Vorlage dahinterliegen.
- **Nachzeichnen erkennt Formen**: gerade Kanten, scharfe Ecken, Rundungen und Kreise werden als Geraden, Drei-Punkt-Bögen und Kreise eingefügt statt als viele kurze Linien (umschaltbar auf Linienzüge). Beim Glätten bleiben Ecken scharf.
- **Nachzeichnen nach Farben** (einzelne Randpixel zwischen zwei Farben werden bereinigt): Ein Farbbild wird in 2 bis 8 Farben zerlegt; jede angehakte Farbe wird für sich nachgezeichnet und in der SVG-Datei in ihrer Farbe gespeichert.
- **Bild als Vorlage auf der Skizzenebene** und **Vorlage kalibrieren**: zwei Punkte im Bild anklicken, wirklichen Abstand eingeben – das Bild bekommt den richtigen Maßstab.
- **SVG und DXF in die offene Skizze einfügen** (eigene Gruppe EINFÜGEN in der Skizzenleiste).
- **Projizieren erweitert**: einzelne Kanten (Kreise bleiben Kreise, Kreisbögen werden Bögen), der Umriss eines ganzen Körpers und die Schnittkurven der Skizzenebene mit einem Körper. Projizierte Geometrie ist violett.
- **Projektion folgt dem Körper**: Ändert sich der Körper, wird die projizierte Geometrie beim Neuberechnen mitgeführt (nächste Kante bzw. Fläche gleicher Art). „Verknüpfung lösen“ macht daraus gewöhnliche Skizzengeometrie.
- **Projektion abgesichert**: Projizierte Geometrie wird vom Löser nicht mehr verschoben, Maße und Abhängigkeiten daran stimmen sofort nach der Neuberechnung, und wenn nach einer großen Änderung nicht eindeutig ist, welche Kante oder Fläche gemeint war, steht ein Warnzeichen an der Skizze und am Element („Geprüft – stimmt“ nimmt es weg).
- **Verschieben und Drehen mit der Maus**: Ausgangspunkt und Ziel bzw. Drehpunkt und Winkel anklicken, mit Vorschau; der Wert lässt sich danach als Zahl ändern.
- **Skizzenpalette**: Ansehen, Schnitt an der Skizzenebene, Profile hervorheben, Normal ↔ Konstruktion.

### Konstruktion
- **Extrusion mit Schrägungswinkel**: Die Seitenwände neigen sich um einen Winkel, auch symmetrisch und nach zwei Seiten. Kreise werden zu Kegeln, Ringe zu Kegelringen (die Öffnung wird enger, wo der Körper breiter wird).
- **Verrundung mit veränderlichem Radius**: Der Radius wächst gleichmäßig vom Anfang zum Ende der gewählten Kante.
- **Fläche löschen**: Bohrungen, Taschen, Verrundungen oder Fasen entfernen – die Nachbarflächen schließen die Lücke. Der Schritt rechnet bei Änderungen am Körper mit; dafür lädt beim ersten Mal der große Geometriekern.
- **Fläche ersetzen**: Eine ebene Fläche wird auf eine andere Ebene gelegt (Grundebene mit Versatz oder Konstruktionsebene, auch geneigt); der Körper wächst bis dorthin oder wird gekürzt.
- **Verrundung mit Stützpunkten**: Zusätzlich zu Anfangs- und Endradius lassen sich Radien an beliebigen Stellen der Kante vorgeben.
- **Fläche versetzen**: ebene Flächen verschieben, Bohrungen und Zapfen im Durchmesser ändern.
- **Ausrichten**: einen Körper mit einer seiner Flächen auf die Fläche eines anderen Körpers legen (gegenüber oder gleich gerichtet, mit Abstand).
- **Verrundung über Kantenketten durchlaufend**: Der Radius läuft vom Anfang einer Kette aneinanderhängender Kanten bis zu ihrem Ende; Stützpunkte gelten in % der Kettenlänge.
- **Skizze: Verschieben/Kopieren, Drehen, Skalieren** der gewählten Elemente über Zahlenwerte; Eckenradien und Fasen wachsen beim Skalieren mit.
- **Trägheitsmomente** Ixx / Iyy / Izz um den Schwerpunkt in den Körpereigenschaften.

### Behoben
- Viele Warnungen des Postprozessors wurden nie übersetzt, weil das Übersetzungswerkzeug an einer Zeile des Postprozessors aus dem Tritt kam. Sie erscheinen jetzt auf Englisch und Chinesisch.

- IGES-Import und -Export lesen ihre Ergebnisdatei jetzt unabhängig vom Dateinamen, den der große Kern vergibt.

### Tests
- Neue Prüfungen für alle Punkte oben (`npm run test:cam`, neu: `npm run test:design`); der G-Code-Prüfer wertet M0 als Spindelhalt.

## v1.0.0-rc.7 – 2026-11-11

### Neues Programmsymbol
- WerkFab hat ein eigenes Symbol: ein „W" als Werkzeugbahn mit Fräser am Ende. Es ersetzt die blaue Raute in App, Installer, Browser-Version und Fenstersymbol.

### Behoben: Zeichnungsfenster blieb leer
- Wurde das Zeichnungsfenster über das Fenster-Menü statt über die Schaltfläche „Zeichnung" geöffnet, blieb das Blatt leer, bis man etwas änderte. Es füllt sich jetzt bei jedem Öffnen.

### Werkzeuge
- `tools/capture-tour.cjs` nimmt die Bildfolgen für das Einführungsvideo auf (von der Skizze bis zum NC-Programm).

## v1.0.0-rc.6 – 2026-11-11

### Behoben: Windows-Version ohne Installation startete nicht
- Die Zip-Version für Windows (`…-windows-x64-portable.zip`, vorher `…-windows-x64.zip`) zeigte seit RC3 nur ein leeres Fenster: Beim Packen fehlte eine Programmdatei, weil die Ausschlussliste unter Windows zu viel traf. Der Installer und die Browser-Version waren nicht betroffen.
- Die Zip-Version wird jetzt bei jedem Release wie die anderen Pakete gestartet und geprüft.

## v1.0.0-rc.5 – 2026-11-11

### Updates direkt von GitHub
- WerkFab sieht beim Start nach einer neuen Version. Die **installierte Windows-App** und das **Linux-AppImage** laden das Update auf Wunsch selbst und installieren es beim Neustart oder beim Beenden.
- Der Windows-Ordner ohne Installation, macOS (ohne gekauftes Zertifikat lässt Apple keine Selbst-Updates zu) und die Browser-Version zeigen einen Hinweis und öffnen die Download-Seite.
- Abschaltbar unter Voreinstellungen → Allgemein → Updates; dort gibt es auch „Jetzt nach Updates suchen". Das ist die einzige Verbindung ins Netz, die das Programm von sich aus aufbaut.

### Online-Demo
- Die Browser-Version läuft jetzt auch direkt im Netz: https://vbleich-lab.github.io/WerkFab/ (wird bei jeder Änderung neu gebaut).

### Starttest der Apps
- Bei jedem Release werden die gepackten Apps für Windows, Linux und macOS einmal gestartet und geprüft, ob die Oberfläche erscheint.
- README-Bilder und Demo-GIF neu aufgenommen (englische Oberfläche).

## v1.0.0-rc.4 – 2026-11-11

### Installer und Apps für Windows, Linux und macOS
- **Windows**: Installer `WerkFab-<Version>-windows-x64-setup.exe` (Installation je Benutzer, Startmenü, Desktop-Verknüpfung, Deinstallation); die Version ohne Installation gibt es weiter als Zip.
- **Linux**: AppImage und tar.gz (x86_64).
- **macOS**: dmg für Apple Silicon und für Intel, ad hoc signiert (nicht von Apple beglaubigt – erster Start per Rechtsklick → Öffnen). Mit eigenem Bearbeiten-Menü, damit Kopieren und Einfügen per Tastatur gehen.
- Linux und macOS werden automatisch auf GitHub gebaut und sind dort nicht von Hand getestet.

### Neuer Name: WerkFab
- Das Programm heißt jetzt **WerkFab** (Werkstück + Fabrikation). Der frühere Name war schon anderweitig vergeben. Gespeicherte Projekte, Einstellungen und Bibliotheken bleiben erhalten; die Windows-App heißt `WerkFab.exe`, die Download-Dateien `WerkFab-<Version>-…zip`.

### Sprachen: Englisch und Chinesisch
- Die Oberfläche gibt es jetzt auf **Deutsch, Englisch und Chinesisch**. Beim ersten Start richtet sie sich nach der Sprache des Browsers (unbekannte Sprachen: Englisch); umstellen unter Voreinstellungen → Einheiten- und Wertanzeige → Sprache.
- Die Texte werden beim Anzeigen übersetzt (Wörterbücher in `js/lang/`), auch Meldungen mit Zahlen und Namen, Tooltips, die Würfelbeschriftung und die exportierte Zeichnung, das Einrichteblatt und die Werkzeugliste. Was keine Übersetzung hat, bleibt deutsch; Kommentare im NC-Programm sind immer deutsch.
- Neue Werkzeuge: `node tools/i18n-extract.mjs` sammelt die Texte aus dem Quelltext, `node tools/i18n-build.mjs merge` baut die Wörterbücher, `npm run test:i18n` prüft sie.

### Sicherheitshinweis am NC-Programm
- Das Fenster „NC-Programm" zeigt jetzt in jeder Sprache den Hinweis, dass jedes Programm vor dem ersten Lauf an der Maschine im Probelauf oder in einem externen NC-Simulator geprüft werden muss. Die README (jetzt auf Englisch, die deutsche Fassung in `README.de.md`) hat dazu einen eigenen Abschnitt.

### Zeichnung: Halbschnitt und abgesetzter Schnitt
- Der Schnitt der Vorderansicht hat einen **Schnittverlauf**: Vollschnitt, **Halbschnitt** (nur die rechte Hälfte geschnitten) oder **abgesetzt** (zwei Ebenen mit Sprung bei einem X-Wert – automatisch links und rechts durch die jeweiligen Bohrungen). Die Schnittlinie in der Draufsicht folgt dem Verlauf, mit dicken Enden und Ecken.

### Fräsen: Restmaterial bei der 2D-Kontur
- Auch die **2D-Kontur** hat „Restmaterialbearbeitung": gefahren werden nur die Stellen, denen ein größerer Fräser nicht folgen konnte (Innenecken, enge Stellen), mit kurzem Überlapp auf die fertige Wand – im Testfall 266 statt 686 mm. Ohne An-/Abfahrbögen, Haltestege und Schlichtdurchgänge; Korrektur im Rechner.

### Skizze: Verlängern und exakte Schnittkanten
- **Verlängern** geht auch an offenen Linienzügen mit Abrundungen oder Fasen.
- Langlöcher, gerundete Rechtecke und Linienzüge mit Abrundungen zählen beim Stutzen und Verlängern mit ihren exakten Bögen als Schnittkanten (vorher angenähert).

### Zeichnung: mehrere Details mit eigenen Maßen, zweiter Schnitt
- **Mehrere Detailansichten** auf einem Blatt („Detail hinzufügen" beliebig oft). Jede hat ihre eigene Vergrößerung (bis 10×), ihren Radius und lässt sich einzeln neu platzieren, verschieben und entfernen.
- **Maße in der Detailansicht**: Längen, Durchmesser, Radien, Winkel, Hinweise und Toleranzrahmen lassen sich direkt im Detail setzen und zeigen die wahren Größen. Sie wandern mit, wenn das Detail verschoben wird, und verschwinden mit ihm.
- **Seitenansicht als Schnitt**: zusätzlich zum Schnitt der Vorderansicht ein zweiter Schnitt quer dazu (Schnittlage X automatisch durch die Bohrungen oder von Hand). Die Schnittlinie mit Pfeilen steht in der Vorderansicht.
- Schnitte und Details teilen sich eine Buchstabenreihe (Schnitt A–A, Schnitt B–B, Detail C …). Ein Detail aus einer Schnittansicht zeigt die Schraffur mit.

### Skizze: Stutzen für Langlöcher und gerundete Konturen, Stutzen durch Wischen
- **Stutzen** geht jetzt auch bei Langlöchern, gerundeten Rechtecken und Linienzügen mit Abrundungen oder Fasen: die Form wird dabei in ihre Linien und Bögen zerlegt, das angeklickte Stück entfernt.
- **Wischen**: Maustaste gedrückt halten und über alles fahren, was weg soll – jedes überfahrene Stück wird gestutzt.
- Ellipsen, Splines und Text bleiben Schnittkanten, lassen sich aber selbst nicht stutzen.

### Fräsen: Restmaterial bei der 2D-Tasche
- Die **2D-Tasche** hat den Schalter „Restmaterialbearbeitung" mit dem Durchmesser des vorigen Fräsers. Gefräst wird dann nur dort, wo der größere Fräser Material stehen gelassen hat (Ecken, enge Stellen) – im Testfall 490 statt 3931 mm Schnittweg.
- Mit Restmaterial wird kein Steuerungszyklus ausgegeben (die Steuerung kennt das Restmaterial nicht).

## v1.0.0-rc.3 – 2026-11-10

### Konstruktion: Gewindebohrung im Bohrungs-Feature
- Die **Bohrung** hat den Schalter „Gewindebohrung" mit Gewindegröße (M3 … M30) und optionaler Gewindetiefe. Gebohrt wird das Kernloch; das Gewinde erscheint als Gewindedarstellung am Modell. Bei Senkbohrungen und Senkungen beginnt es unter der Senkung.
- In der Zeichnung heißt die Bohrung dann automatisch nach dem Gewinde („4× M8×1,25 ↧8,5"), mit Dreiviertelkreis in der Draufsicht und gestrichelten Linien in den Seitenansichten.

### Skizze: Versatz als Klick-Werkzeug
- **Versatz** arbeitet jetzt wie Abrunden und Fase: Werkzeug wählen, mit der Maus neben eine Kontur fahren (die Seite bestimmt die Richtung, Vorschau des Ergebnisses), klicken, Abstand bestätigen (vorbelegt mit dem letzten Wert). Das Werkzeug bleibt aktiv, Esc beendet.
- Neu auch für **offene Linienzüge** (Versatz links oder rechts der Linie, Ecken auf Gehrung, sehr spitze Ecken abgeschnitten). Kreise bleiben Kreise, einfache Rechtecke bleiben Rechtecke (ein Eckenradius wächst mit).
- Mit vorher gewählten geschlossenen Konturen arbeitet die Schaltfläche wie bisher sofort.
- **Spiegeln mit Vorschau**: Elemente wählen, „Spiegeln“, über die Spiegelachse fahren (das Spiegelbild wird angezeigt) und klicken. Auch Konstruktionslinien dienen als Achse. Wie bisher geht auch: Achse als letztes Element mitwählen.
- **Muster mit Vorschau**: Elemente wählen, „Rechteck-Muster“ oder „Kreis-Muster“; die Maus zeigt den Abstand der ersten Kopie bzw. den Mittelpunkt, die Kopien erscheinen als Vorschau. Nach dem Klick eine Eingabe statt vier („3; 20; 1; 20“ bzw. „6; 360“), vorbelegt mit dem Gezeigten. Fast waagerechte oder senkrechte Abstände rasten auf die Achse.
- Neues Modul `js/sketchoffset.js`, Test `tools/test-sketchoffset.mjs` (19 Prüfungen, auch Spiegeln) in `npm run test:sketch`.
- Zeichnung: Eine Ansicht ohne Linien (noch kein Körper sichtbar) erzeugte ungültige Zahlen im Blatt – sie wird jetzt ausgelassen. Die Hinweislinie einer Fasenangabe zeigt vom Teil weg.

### Zeichnung: Winkelmaße, Hinweise, Toleranzen
- **Winkelmaß**: Richtung „Winkel" wählen, dann die Ecke und je einen Punkt auf beiden Schenkeln anklicken – Maßbogen mit Gradzahl.
- **Hinweis mit Pfeil**: Stelle in einer Ansicht anklicken (rastet an Ecken), Text eingeben; Winkel der Hinweislinie einstellbar.
- **Zusatz hinter der Maßzahl**: Textfeld je Maß für Toleranz, Passung oder Anzahl („±0,1", „H7", „4×") – auch bei Durchmesser, Radius und Winkel.
- **Mittellinien**: Achsen von Zylindern (Wellen, Zapfen, Bohrungen) erscheinen als Strichpunktlinie, wo die Achse in der Blattebene liegt, und als Kreuz, wo sie auf den Betrachter zeigt; im Dialog abschaltbar.
- **Pfeilspitzen** der Maße sind jetzt 2,5 mm lang (vorher drei Linienbreiten, etwa 0,5 mm).
- **Maße mit der Maus verschieben**: eigene Maße und Hinweise im Blatt greifen und ziehen – Abstand der Maßlinie, Winkel (und Länge) der Hinweislinie, Radius des Winkelbogens; mit Vorschau beim Ziehen.
- **Oberflächenzeichen**: „Oberflächenzeichen hinzufügen“, eine Körperkante anklicken, Rauheit eingeben (z. B. Ra 3,2). Das Zeichen (Haken mit Querstrich nach ISO 1302, materialabtragend) steht auf der Seite der Kante, von der geklickt wurde, und lässt sich mit der Maus in 15°-Schritten drehen.
- Oberflächenzeichen in drei Formen: spanend, beliebiges Verfahren, ohne Materialabtrag.
- **Form- und Lagetoleranzen**: Toleranzrahmen mit Hinweislinie – Art (Position, Ebenheit, Geradheit, Rundheit, Zylinderform, Parallelität, Rechtwinkligkeit, Neigung, Koaxialität, Symmetrie, Rundlauf), Toleranzwert und Bezüge („Ø0,05 A B“). Die Symbole sind gezeichnet, nicht aus einer Schrift.
- **Bezug**: gefülltes Dreieck auf der Kante mit Buchstabe im Quadrat; der nächste freie Buchstabe wird vorgeschlagen.
- **Gewinde** werden normgerecht dargestellt: in Achsrichtung gesehen ein dünner Dreiviertelkreis, Bolzengewinde von der Seite mit dünnen Linien am Kerndurchmesser und dem Gewindenamen an einer Hinweislinie; Gewindebohrungen heißen in der Bohrungsangabe „M8×1,25 ↧12“ statt nach dem Kernloch.
- Gewindebohrungen erscheinen auch von der Seite: dünne gestrichelte Linien am Nenndurchmesser über die Gewindelänge, mit Abschlusslinie.
- **Fasenangabe**: Richtung „Fase“ wählen und beide Enden der schrägen Kante anklicken – ergibt „2×45°“ bzw. „2×3“ an einer Hinweislinie.
- Test `npm run test:drawing` (23 Prüfungen).

### Rendern: Studio-Look
- Neuer Hintergrund **„Studio-Verlauf"** (Voreinstellung): weicher senkrechter Verlauf passend zur Umgebung (hell, dunkel, warm, neutral) statt der unscharfen Umgebung mit ihren hellen Lichtflächen; der Boden ist ein Lichtfleck unter dem Teil, der zum Rand hin ausblendet – keine Horizontlinie mehr.
- Weicher Kontaktschatten unter dem Teil, kräftigeres Hauptlicht und etwas zurückgenommene Belichtung: das Teil wirkt plastischer und nicht mehr ausgewaschen. Spiegelung in der Voreinstellung dezenter (0,12 statt 0,25).
- „Umgebung (unscharf)" und „Einfarbig" bleiben wählbar; bestehende Projekte mit eigener Hintergrund-Einstellung ändern sich nicht.

### Drehen: freie Konturen mit der C-Achse
- **Neue Operation „Kontur Planfläche"**: Kurven einer Skizze auf der Stirnseite mit axial stehendem angetriebenem Fräser (X und C gemeinsam, Fanuc Polar-Interpolation G12.1). Fräser auf der Kurve, innen oder außen an geschlossenen Konturen; offene Kurven hin und zurück; Zustellung in Z.
- **Neue Operation „Kontur Mantelfläche"**: Kurven einer Skizze, die längs zur Drehachse liegt, werden auf den Umfang gewickelt und mit radial stehendem Fräser gefräst (Z und C gemeinsam). Fanuc mit Zylinder-Interpolation (`G19 W0 H0`, `G7.1 C<Radius>` … `G7.1 C0`, `G18`) über die neuen Vorlagen „Zylinder-Interpolation ein/aus"; ohne Vorlage mit Hinweis.
- **Neue Operation „Tasche Planfläche"**: Tasche aus den geschlossenen Konturen einer Skizze auf der Stirnseite (innere Konturen bleiben als Inseln), von innen nach außen geräumt, Eintauchen auf einer Rampe entlang der innersten Bahn, innerhalb einer Ebene ohne Abheben; Polar-Interpolation.
- Simulation: die gefrästen Konturen erscheinen als Bänder auf Planfläche und Umfang; NC-Prüfung und Dreh-Prüfer kennen G7.1.
- Tests: Bahn liegt auf den Skizzenkurven (abgewickelt auf 0,001 mm), Tasche bleibt in der Kontur und räumt vollständig; 9 neue Prüfungen in `npm run test:lathe`.

### Dreh-Postprozessoren: strenger Prüfer und Sicherheitskorrekturen
- **Neuer Prüfer für Drehprogramme** (`tools/lib/lathe-lint.mjs`) für Fanuc, Okuma OSP-L und LinuxCNC: Werkzeugaufruf, Hauptspindel, angetriebenes Werkzeug und C-Achse, Vorschub, Dreh- und Gewindezyklen samt Konturzeilen, Polar-Interpolation und der Ort des Revolverwechsels. `npm run test:lathe`: die Beispielwelle mit allen Operationen als Bahn und als Zyklen, 86 Prüfungen.
- **Revolver schaltet nicht mehr am Teil**: Der Werkzeugwechsel stand 2 mm neben dem Rohteil und 5 mm vor der Planfläche. Jetzt Fanuc `G28 U0 W0` (auch am Programmende), Okuma und LinuxCNC eine Wechselposition (Voreinstellung Rohteil-Ø + 200 mm, 100 mm vor dem Sicherheitsabstand; neue Postprozessor-Eigenschaften „Werkzeugwechsel X (Ø)" und „Werkzeugwechsel Z").
- Keine Fahrt in Werkstückkoordinaten mehr am Programmanfang, bevor ein Werkzeug aufgerufen ist.
- **Satznummern + Drehzyklen**: Konturzeilen bekamen eine zweite N-Nummer (`N200 N9010 …`), der Zyklus fand seine Kontur nicht. Zeilen mit eigener Nummer behalten sie, die laufende Nummerierung überspringt diese Werte.

### G-Code-Postprozessoren: strenger Prüfer und Sicherheitskorrekturen
- **Neuer G-Code-Prüfer** (`tools/lib/iso-lint.mjs`) für Fanuc/ISO, Okuma OSP-M, LinuxCNC, GRBL und Sinumerik 840D: Wörter jedes Satzes und der Zustand der Steuerung (Maßeinheit, Werkzeug und Längenkorrektur, Spindel und Drehrichtung, Vorschub, Radiuskorrektur, Bohrzyklus, Kreisgeometrie). `npm run test:iso`: jedes Programm in fünf Optionskombinationen, 100 Prüfungen.
- **Fanuc**: Werkzeuglängenkorrektur `G43 H…` nach jedem Werkzeugwechsel (fehlte ganz); vor dem Werkzeugwechsel und am Programmanfang `G91 G28 Z0`.
- **Alle Steuerungen mit Längenkorrektur**: keine Z-Fahrt in Werkstückkoordinaten mehr am Programmanfang, bevor ein Werkzeug mit Korrektur aktiv ist (LinuxCNC `G53 G0 Z0`, Sinumerik `G0 SUPA Z0 D0`, Okuma ohne).
- **Linksgewinde mit G74**: Spindel läuft dafür links (`M4`), danach wieder rechts.
- **Sinumerik**: Bohrzyklen CYCLE81/82/83 bekommen ihren Vorschub (`F…` vor dem Zyklus; vorher galt der Vorschub der vorigen Operation). Rückzug in Maschinenkoordinaten als `G0 SUPA Z0 D0` statt G28/G53.
- **Okuma OSP-M**: kein `G5.1` (Fanuc-Glättung) und kein G28/G53-Rückzug mehr (G53 hebt dort die Längenkorrektur auf) – mit Hinweis.
- Bohrpositionen eines Zyklus ohne führendes Leerzeichen.

### Fräsen: kürzester sicherer Weg zwischen den Schnitten
- Neue Rückzugsrichtlinie **„Kürzester sicherer Weg (über dem Restmaterial)"**: Das Werkzeug hebt zwischen zwei Schnitten nur so weit ab, wie das Material auf dem Weg es verlangt – Rohteil abzüglich allem, was das Setup bis dahin gefräst hat, nie unter dem Modell – plus Sicherheitsabstand, und beginnt den Vorschub erst dort. Voreinstellung für neue 3D-Operationen; bestehende Operationen bleiben beim vollständigen Rückzug. Mit gewählten Spannmitteln bleibt es beim vollständigen Rückzug.
- Am Prüfteil nach dem Schruppen: Ecken-Restmaterial 41 → 29 min, Steilbereiche 44 → 35 min, Spirale 31 → 23 min, Planflächen 8,4 → 6,7 min.
- Test: Eilgänge gegen das exakte Teil und gegen ein eigenes, feineres Restmaterial-Modell geprüft (mindestens 1,00 mm Abstand), Schnittbahn unverändert.

### Heidenhain und Fräsen: Feinschliff
- **Neuer Klartext-Prüfer** (`tools/lib/hh-lint.mjs`): prüft jeden Satz gegen die Klartext-Regeln und führt den Zustand der Steuerung mit (Werkzeug, Spindel, Vorschub, Kreismittelpunkt, Radiuskorrektur, Zyklus, Label, Schwenkebene, Zyklusparameter, Kreisendpunkte). Er läuft über alle Frässtrategien und über ein Programm mit allen Zyklen in sechs Optionskombinationen (`npm run test:hh`, 74 Prüfungen; dazu 44 in `test:cam`).
- **Geschwenkte Aufspannung**: Freifahren vor dem Schwenken und am Ende mit `M140 MB MAX` statt einer Höhe über dem noch nicht geschwenkten Nullpunkt; am Programmende `PLANE RESET TURN` (Achsen zurück auf 0); Werkzeugwechsel im ungeschwenkten System. Zyklus 19 positioniert jetzt die Drehachsen (`L A+Q120 C+Q122`, nach der Kinematik der Maschine) und wird vollständig zurückgesetzt.
- **Radiuskorrektur ohne APPR/DEP** endet auf der Abfahrbewegung in der Ebene (R0 bzw. G40) statt auf dem reinen Z-Rückzug danach.
- **Kreisbögen**: Schraubenlinien-Stücke werden nicht mehr zu Ketten verbunden, deren Endpunkt neben dem Kreis liegt (trat bei der 3D-Spirale auf); Bögen enden nur auf Punkten, die auf dem Kreis liegen; Reste eines Vollkreises werden ein Bogen um denselben Mittelpunkt statt einzelner Geraden.
- **Zyklen mit Tiefe 0** (Skizze ohne Tiefe) werden nicht mehr ausgegeben – stattdessen die Bahn mit Hinweis; der Zyklus beginnt dann an der Oberkante der Operation.
- Kommentare: Minuszeichen, Gedankenstriche, Grad- und Anführungszeichen bleiben lesbar („−Y nach oben" wurde zu „Y nach oben"); der Werkzeugdurchmesser steht nicht mehr doppelt im Werkzeugkommentar.
- **2D-Tasche**: Die Ringe einer Ebene werden ohne Abheben verbunden (Übergang genau einen Bahnabstand lang) – ein Eintauchen pro Ebene statt eines pro Ring; im Beispielteil 37 % weniger Weg.
- **Kreistasche**: taucht auf einer Schraubenlinie ein (kleiner als der Fräser, kein Kern) statt senkrecht in der Mitte; Ausgabe als CP-Satz.
- **Schlankere NC-Programme**: Punkte, die auf der Geraden zwischen ihren Nachbarn liegen, entfallen (höchstens ein Viertel der Toleranz der Operation, maximal 0,002 mm). 3D-Schruppen mit Versatzbahnen: 73 % weniger Sätze bei gleicher Bahn.

### Drehen: angetriebene Werkzeuge (C-Achse)
- **Neue Operation „Bohren angetrieben"** (Reiter DREHEN): axial in die Planfläche auf einem Lochkreis oder radial als Querbohrung in den Durchmesser. Positionen über Anzahl + Startwinkel oder einzelne Winkel („0; 90; 200"), mit Entspanen.
- **Bohrungen aus dem Modell übernehmen**: erkennt Bohrungen parallel zur Drehachse und Querbohrungen durch die Achse und trägt Lochkreis bzw. Position Z, Winkel und Tiefe ein (beim Anlegen automatisch).
- **NC-Ausgabe** mit C-Wort; neue Postprozessor-Vorlagen „C-Achse und angetriebenes Werkzeug ein/aus" für Fanuc (M45/M46, M13), Okuma (M110/M109, SB= M13) und LinuxCNC. Danach läuft die Hauptspindel wieder an. Die M-Codes sind maschinenabhängig – das Programm weist darauf hin.
- **Simulation**: Werkzeug steht bei Querbohrungen radial, Bohrungen erscheinen im gedrehten Rohteil; Anzeige X/Z/C.
- **NC-Prüfung**: Zeilen mit C werden im Backplot am richtigen Winkel gezeichnet und nicht gegen das Drehprofil geprüft.
- **Neue Operation „Nut angetrieben"**: Nut längs der Drehachse (Passfedernut) mit radial stehendem Fräser, an einem oder mehreren Winkeln, in radialen Zustellungen im Zickzack; offen zur Planfläche oder mit Eintauchen am Start.
- **Neue Operation „Schlüsselflächen"**: Zweiflach, Vierkant, Sechskant am Teilende mit axial stehendem Schaftfräser; Schlüsselweite, Länge, Zustellung radial und in Z. Ausgabe in **Polar-Interpolation** (Fanuc G12.1 … G13.1, X als Durchmesser, C in mm, Eilwege als schnelle G1) über die neuen Vorlagen „Polar-Interpolation ein/aus"; ohne Vorlage als kurze X/C-Schritte (Sehnenfehler ≤ 0,01 mm) mit Hinweis.
- Simulation: Nuten als Ausschnitt im Rohteil, Flächen werden am gedrehten Rohteil abgeschnitten; NC-Prüfung liest G12.1/G13.1.
- Tests: 30 neue Prüfungen in `npm run test:cam` (Positionen, Tiefen, Eilgänge, Geradheit der Flächenbahnen, alle drei Dreh-Postprozessoren).

### Skizze: Abrunden und Fase
- **Ecke anklicken**: Abrunden und Fase sind Klick-Werkzeuge wie Stutzen – Werkzeug wählen, über eine Ecke fahren (Vorschau des Ergebnisses), anklicken, Wert bestätigen (vorbelegt mit dem letzten Wert); das Werkzeug bleibt für weitere Ecken aktiv, Esc beendet. Vorher gewählte Eckpunkte werden wie bisher auf einmal geändert.
- **Neues Werkzeug Skizzen-Fase** (gleicher Abstand oder ungleich „2; 3“), neben Abrunden in der Skizzenleiste und im Markierungsmenü; im Eigenschaftenfenster pro Eckpunkt Radius (R) und Fase (F).
- Abrunden und Fase wirken jetzt auch an **Rechteckecken** (das Rechteck wird ein Linienzug, bleibt über Horizontal-/Vertikal-Bedingungen rechtwinklig, Formeln wie `=laenge` bleiben erhalten) und an Punkten, an denen **zwei einzelne Linien** zusammentreffen (sie werden zu einem Linienzug verbunden, Bedingungen werden umnummeriert).
- **Exakte Geometrie**: gerundete/gefaste Ecken werden im Körper echte Zylinder- und Fasenflächen statt vieler Facetten (Volumen am Prüfteil exakt); offene Linienzüge mit Rundung behalten ihren Bogen auch bei Flächen und Pfaden (wurde vorher ignoriert).
- Anzeige und CAM-Konturen: Bögen mit höchstens 0,005 mm Sehnenfehler (vorher feste 0,4-mm-Schritte, höchstens 64 Stück).
- Zu große Radien/Fasen werden auf jeder Kante gemeinsam verkleinert und gemeldet, statt einzeln auf die halbe Kantenlänge gekürzt.
- Spiegeln behält Rundungen und Fasen (wurden vorher verworfen).
- Tests: `tools/test-sketchcorner.mjs` (29 Prüfungen) in `npm run test:sketch`.

## v1.0.0-rc.2 – 2026-11-09

### Neu
- **Dreh-Schlichtzyklus der Steuerung**: Konturschlichten „Als Steuerungszyklus ausgeben“ schreibt Fanuc `G70 P…Q…` bzw. Okuma `G87 N…` auf die Kontur des Schruppzyklus davor (G71 / G85). Das Schlichtaufmaß geht jetzt als `U` an die Steuerung, die Zykluskontur ist die Fertigkontur (schneidenradiuskompensiert), der Schlichtvorschub steht im ersten Konturblock. Die NC-Prüfung/Simulation liest G70/G87 und das Aufmaß U mit.
- **Exakte Flächenberührung in 3D**: die Höhenkarte kennt jetzt die Dreiecke des Netzes; Kugel- und Schaftfräser werden an Fläche, Kante und Ecke der Dreiecke um die erwartete Berührstelle exakt abgesenkt (auch Dreiecke kleiner als das Raster und Wandoberkanten zwischen den Kantenproben). Schlichtbahnen am Prüfteil: tiefster Punkt 0,02–0,026 → ≤ 0,013 mm gegen die ideale Kugel, davon bis 0,005 mm Facettenfehler des Prüfnetzes. Testtoleranz Schlichten 0,04 → 0,02 mm.
- **Automatische CAM-Tests** (`npm run test:cam`, 90 Prüfungen): alle 36 Frässtrategien an einem Prüfteil mit exakt bekannter Form, alle Postprozessoren, alle Drehoperationen, Lochmuster und Bohrreihenfolge. Laufen bei jedem Push auf GitHub.

### Behoben (von den neuen Tests gefunden)
- 3D-Strategien schnitten an **senkrechten Außenecken** bis 0,46 mm ins Teil: die Höhenkarte sucht jetzt auch die Eckpunkte selbst.
- **Z-Ebenen-Strategien** (Kontur, Steil & Flach, Räumen, Adaptiv 3D, Materialeinfahrt, Ecke) lagen bis 0,37 mm zu nah an Wänden: Konturen werden jetzt zwischen den Rasterpunkten exakt verfolgt (Marching Squares + Bisektion) statt aus Rasterzellen zusammengesetzt.
- **Aufmaß** wirkt jetzt senkrecht zur Fläche statt nur in Z: an steilen Wänden blieb vorher seitlich kein Aufmaß stehen.
- Bahnen über **Wandkanten** (Parallel, Spirale, Radial, HSC-Kontur, Morph …) schnitten die Kante bis 0,4 mm an: steile Sprünge werden jetzt immer eingegrenzt.
- **Schaftfräser** an schrägen/gewölbten Flächen bis 0,26 mm zu tief: der Werkzeugrand wird jetzt mitgeprüft.
- **Adaptiv 3D** hielt das Aufmaß um bis 0,18 mm nicht ein (Rasterrundung).
- **3D-Horizontal** schnitt bis 0,5 mm in ansteigende Flächen.
- **Drehen**: Schneidenmodell korrigiert (Schneidenrundung bis zum Tangentenpunkt der Nebenschneide), Profil feiner und sicher abgetastet, Ecken werden nachverfeinert, Punktreduktion nach Douglas-Peucker – Konturschlichten schnitt Kanten bis 0,1 mm an.

## v1.0.0-rc.1 – 2026-11-09

Erster Release Candidate für WerkFab 1.0.

### Neu seit den Vorabversionen
- **CAM-Strategietest** an einem eigenen Prüfteil (36 Operationen): alle Strategien ohne Verletzung des Fertigteils (außer Gewindebohren/Entgraten, die bewusst bis auf Kontur gehen).
- 3D-Bahnen glätten mit Douglas-Peucker statt gierig; steile Sprünge an Wandkanten werden nachverfeinert.
- Höhenkarte mit Kanten-Unterabtastung: Kugelfräser schneiden nicht mehr in senkrechte Außenwände.
- Restmaterial in Ecken: Vergleich der bearbeiteten Fläche statt Werkzeugmittelpunkt-Höhen (296 → 18 min am Prüfteil).
- **Schneller rechnen**: Adaptiv 3D 23 → 8 s, 2D-Adaptiv 16 → 4,5 s, Geodätisch 20 → 9,4 s, 3D-Radial 7 → 4,6 s bei identischen Bahnen.
- Simulation prüft den Werkzeugschaft mit dem echten Schaftdurchmesser.
- **Blech**: geschlossene Ecken (Gehrung mit Spalt) und Eckfreistellung rund/eckig in der Abwicklung und im gebogenen Teil.
- Lasche an Lasche (U-Falz, Z-Stufe, Umschlag).
- Steuerungszyklen: Taschen, Nuten, Zapfen, Lochkreise/-raster (Heidenhain, Sinumerik), Dreh-Schrupp- und Gewindezyklen (Fanuc, Okuma).
- Heidenhain APPR/DEP, Helix-Ausgabe, Syntaxprüfung.
- Postprozessor-Editor mit Live-Vorschau und eigener Bibliothek.
- 4-Achs-Simultan (Rotation, Schruppen, Abwickeln) mit Zylinder-Simulation und NC-Prüfung.
- Drehen innen (Bohren, Innendrehen, Innen-Einstich, Innengewinde) und Schneidengeometrie in der Prüfung.
- 3+2-Kinematik mit Achsgrenzen- und Tischkollisionsprüfung.

### Bekannt
- Okuma-Ausgabe ist nicht an einer echten Steuerung geprüft – Probelauf!
- Kein simultanes 5-Achs-Fräsen, keine angetriebenen Werkzeuge beim Drehen.
