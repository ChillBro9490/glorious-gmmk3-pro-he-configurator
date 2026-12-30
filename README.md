# Becsi Glorious Configurator

Saját, könnyű konfigurátor készülőben a **Glorious GMMK 3 Pro HE 65% Wired
(ANSI)** billentyűzethez, a bugos Glorious Core helyett.

## Jelenlegi állapot: 0.2 – polling írásteszt

A valódi billentyűzeten a felismerés sikerült: `342D:E3DA`, HE beállítási
gyűjtemény `0xFFFF / 0x02`, 64 bájtos feature report.

Ez a változat egyetlen engedélyezett írást tud végrehajtani, külön
megerősítés után: **8000 Hz polling az 1. profilra**. Más beállítást nem
módosít.

- WebHID segítségével felismeri a pontos modellt;
- ellenőrzi a HE beállítási HID gyűjteményt (`0xFFFF / 0x02`);
- ellenőrzi a 0-s, várt 64 bájtos feature reportot;
- megjeleníti a bejövő HID-eseményeket;
- letölthető diagnosztikai JSON-t készít;
- egyetlen, engedélylistás HID írási hívás van: polling parancs.

További írási funkció csak külön, visszafordítható teszt és engedély után
kerülhet bele.

## Használat Windowson

1. Zárd be teljesen a Glorious Core-t.
2. Csomagold ki a ZIP-et, és nyisd meg a benne lévő `app` mappát.
3. Az `app` mappában indíts csak a saját gépen elérhető helyi szervert:

   ```powershell
   py -m http.server 8765 --bind 127.0.0.1
   ```

   Ha a `py` parancs nem működik:

   ```powershell
   python -m http.server 8765 --bind 127.0.0.1
   ```

4. Brave-ben, Chrome-ban vagy Edge-ben nyisd meg:

   ```text
   http://localhost:8765
   ```

5. Kattints a **Billentyűzet kiválasztása** gombra, és válaszd ki a
   billentyűzetet.
6. Ha minden ellenőrzés zöld, kattints a **8000 Hz teszt küldése** gombra,
   és erősítsd meg a tesztet.

A WebHID biztonságos környezetet igényel, ezért a `localhost` címen futó
változatot használd, ne közvetlenül az `index.html` fájlt.

## Fejlesztés

Node.js 20 vagy újabb szükséges a tesztekhez:

```bash
npm run check
```

Nincs külső futásidejű függőség és nincs build lépés.

## Tervezett funkciók

1. Eszközfelismerés és diagnosztika — **kész, hardveren igazolva**
2. Biztonsági mentés és visszaállítási terv
3. Egyetlen, ártalmatlan és visszafordítható írási teszt — **0.2-ben elkészült, hardveres eredményre vár**
4. Actuation és Rapid Trigger billentyűnként
5. Valorant-, írás- és saját preset
6. Polling rate, profilok és rétegek
7. Tekerő és billentyűkiosztás
8. Világítás, ha a protokoll megbízhatóan feltérképezhető

A Snap Tap/SOCD nem tervezett funkció: a billentyűzet firmware-e nem
támogatja, külső szoftveres utánzása pedig játékbeli fiókkockázatot jelenthet.

## Források és jogi megjegyzés

A modell- és protokollkutatáshoz használt nyilvános forrásokat a
[`docs/research.md`](docs/research.md) sorolja fel. Ez nem hivatalos Glorious
projekt. A Glorious és a GMMK a tulajdonosaik védjegyei.
