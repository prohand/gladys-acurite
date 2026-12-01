# AcuRite

Holen Sie die AcuRite-Wetterstationen und -Sensoren (Atlas, 5-in-1, Iris, Innensensoren, Blitzdetektor…) Ihres **My-AcuRite**-Kontos in Gladys.

## Voraussetzungen

- Ein mit dem Internet verbundener AcuRite-Hub (**AcuRite Access** oder **smartHUB**), der die Messwerte Ihrer Sensoren an My AcuRite sendet.
- Ihr [My-AcuRite](https://www.myacurite.com)-Konto (E-Mail-Adresse und Passwort).

AcuRite bietet keinen lokalen Zugriff auf seine Hubs: Die Integration liest denselben Cloud-Dienst wie das My-AcuRite-Dashboard, eine Internetverbindung ist also nötig.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **AcuRite** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Im Tab **Konfiguration** der Integration:

| Feld                     | Zweck                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| E-Mail, Passwort         | Die Zugangsdaten Ihres My-AcuRite-Kontos.                                                                                              |
| Einheiten                | Metrisch (°C, km/h, mm, km) oder imperial (°F, mph, in, mi), unabhängig von der Anzeige in My AcuRite. Der Luftdruck ist immer in hPa. |
| Aktualisierungsintervall | Wie oft My AcuRite gelesen wird, in Sekunden (Standard 300). Die Hubs senden etwa alle fünf Minuten.                                   |
| Offline nach             | Minuten ohne Meldung, nach denen ein Sensor als offline gilt (Standard 120).                                                           |

Speichern Sie und klicken Sie auf **Verbindung testen**: Die Meldung nennt die Anzahl der gefundenen Hubs und Sensoren. Bei einem Fehler (Passwort abgelehnt, Dienst nicht erreichbar) erklärt ihn der Verbindungsstatus oben auf der Seite. Ein abgelehntes Passwort wird nicht automatisch erneut versucht: Korrigieren Sie es und speichern Sie.

## Geräte

Jedes Gerät Ihrer Hubs wird zu einem Gladys-Gerät, das Sie im Tab **Entdecken** hinzufügen. Je nach Modell bietet es:

- Temperatur, Luftfeuchtigkeit, Taupunkt, gefühlte Temperatur, Hitzeindex, Windchill;
- Luftdruck (hPa);
- Windgeschwindigkeit, mittlere Windgeschwindigkeit, Böen, Windrichtung (Grad);
- Niederschlag, UV-Index, Lichtstärke (Lux);
- Entfernung des letzten Blitzeinschlags;
- schwache Batterie und Signalstärke.

Alle Werte sind schreibgeschützt und werden im Verlauf gespeichert. Das Transport-Badge zeigt **Cloud** oder **Nicht erreichbar**, wenn My AcuRite nicht antwortet oder der Sensor nichts mehr meldet.

## Szenen und Dashboards

**Auslöser**

- **Blitz erkannt**: Ein Blitzsensor hat seit der letzten Aktualisierung neue Einschläge gezählt. Filter: der Sensor. Variablen: Anzahl neuer Einschläge, Entfernung des letzten Einschlags und ihre Einheit, Sensorname.
- **Sensor online oder offline**: Ein Sensor meldet nichts mehr (nach der Frist „Offline nach“) oder meldet sich wieder. Filter: der Sensor, der neue Status. Variablen: neuer Status, Sensorname, Zeit der letzten Meldung.

**Aktionen**

- **AcuRite-Sensoren aktualisieren**: liest My AcuRite sofort. Ausgaben: Anzahl gelesener Sensoren, Anzahl Offline-Sensoren.
- **AcuRite-Messwerte abrufen**: die letzten Messwerte eines Sensors. Ausgaben: eine einzeilige Zusammenfassung (zum Beispiel „20 °C · 54 % · SW 16.1 km/h · 1013.2 hPa · 3 mm“), Temperatur, Luftfeuchtigkeit, Windgeschwindigkeit, Niederschlag, Luftdruck, online, schwache Batterie, letzte Meldung. Praktisch, um das Gartenwetter in einer Nachricht zu senden.

**Widget „AcuRite-Station“**

Fügen Sie es einem Dashboard hinzu und wählen Sie einen Sensor (sonst den ersten des Kontos): Name, fünf Hauptwerte, Verbindungsstatus, Batterie, Windrichtung, Zeit der letzten Meldung, Hub und eine Schaltfläche **Aktualisieren**.

## Gut zu wissen

- AcuRite veröffentlicht keine offizielle API: Die Integration nutzt die des My-AcuRite-Dashboards. Ändert AcuRite sie, kann ein Update der Integration nötig sein.
- Der AcuRite-Blitzzähler beginnt jeden Tag bei null: Die Integration zählt nur die neuen Einschläge.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-acurite/issues).
