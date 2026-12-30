# Protokollkutatás

Utolsó ellenőrzés: 2026-12-30.

## Célmodell

- Glorious GMMK 3 Pro HE 65% Wired
- ANSI / US kiosztás
- stock Glorious firmware
- nincs VIA/QMK támogatás

## Nyilvános források

- Glorious GMMK 3 Pro HE termékútmutató:
  <https://www.gloriousgaming.com/pages/guide-gmmk3-pro-he>
- OpenMouse keyboard-protocol, Glorious támogatás:
  <https://github.com/OpenMouse-Project/keyboard-protocol/blob/main/docs/glorious-support.md>
- Wheelguard, amelyből az OpenMouse Glorious protokollja származik:
  <https://github.com/djshiye/wheelguard>

Az OpenMouse dokumentációja szerint a Glorious HE protokoll még nincs valódi
hardveren igazolva. A billentyűzetek nem jelentik vissza a beállításaikat,
ezért a későbbi konfigurátornak saját állapotot és biztonsági mentést kell
kezelnie.

## A prototípusban használt azonosítók

A célmodellhez három lehetséges USB-azonosítót találtunk:

- `342D:E3DA`
- `3794:B310`
- `3794:B300`

A HE beállítási felület a nyilvános protokoll-leírás alapján:

- usage page: `0xFFFF`
- usage: `0x02`
- feature report ID: `0`
- várt méret: 64 bájt

A 0.1-es változat ezeket csak ellenőrizte, és a valódi billentyűzeten minden
ellenőrzés sikerült (`342D:E3DA`). A 0.2-es változat egyetlen engedélyezett
feature reportot küldhet külön megerősítés után: `0x04` polling parancs,
1. profil, 8000 Hz, checksum a 7. bájton. A teszt oldalletöltésenként egyszer
kísérelhető meg, és csak a `342D:E3DA` azonosítójú eszközre engedélyezett.

## Biztonsági szabályok a további fejlesztéshez

1. Ismeretlen USB-azonosítóra nem írunk.
2. Hiányzó vagy eltérő HID gyűjteményre nem írunk.
3. Eltérő reportméret esetén nem írunk.
4. Firmware-frissítés, bootloader és gyári visszaállítás nem kerül a programba.
5. Az első írási teszt egyetlen, ártalmatlan és visszafordítható beállítás legyen.
6. Minden írás előtt legyen mentett állapot és egyértelmű visszaállítási út.
7. A parancsokat allow-list alapján kell ellenőrizni küldés előtt.
8. A Snap Tap/SOCD külső szoftveres utánzását nem valósítjuk meg.
