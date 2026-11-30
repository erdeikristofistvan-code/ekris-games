# Puzzle (szerveres változat)

Böngészős kirakós játék. A feltöltött képek, zenék és a háttérbeállítások a **szerveren** tárolódnak,
így mindenki ugyanazt látja, bármelyik gépről nyitja meg. Belépés nincs: aki eléri az oldalt, az tölthet fel és törölhet.

## Fájlok
- `index.html` – a játék
- `api.php` – a szerveroldali rész (feltöltés, törlés, beállítások)
- `data/` – ide kerülnek a feltöltések; az `api.php` az első futáskor magától létrehozza

## Telepítés ingyenes PHP tárhelyre
1. Válassz olyan tárhelyet, ahol van **PHP 7.4 vagy újabb**, FTP vagy fájlkezelő, és a mappák írhatók.
2. A tárhely webgyökerébe (általában `htdocs` vagy `public_html`) töltsd fel a gyűjtemény kezdőlapját (`index.html`,
   `hatter.svg`), mellé pedig a `puzzle` mappát (`index.html`, `api.php`, `kezdokep.svg`).
3. Nyisd meg a weboldal címét. Az első feltöltéskor létrejön a `data` mappa. Ha hibát kapsz, hogy nem írható, állíts be
   írási jogot a mappára a fájlkezelőben (755 vagy 775).
4. Ha egy nagyobb kép vagy zene feltöltése hibával áll meg, a tárhely `upload_max_filesize` / `post_max_size` korlátja
   kicsi. Sok tárhelyen ez a vezérlőpulton átállítható; ha nem, kisebb fájlt tölts fel. (A képeket a játék a
   böngészőben 1600 képpontra kicsinyíti, ez ritkán okoz gondot, a zenéknél gyakoribb.)

A tárhely kiválasztásánál érdemes megnézni: mekkora a tárhely (a zenék sok helyet foglalnak), van-e feltöltési méretkorlát,
és hogy nem szúr-e be reklámot az oldalba, mert az elronthatja a játékot.

## Helyi kipróbálás
Ha van PHP a gépen: `php -S localhost:8000` a mappában, majd `http://localhost:8000`.
Az `index.html` fájl dupla kattintással megnyitva **nem** működik teljesen, mert a feltöltésekhez szerver kell.

## Biztonság
- Csak valódi képek (JPEG, PNG, WebP, GIF) és hangfájlok (mp3, ogg, wav, m4a, aac, flac, webm) fogadhatók el.
  A fájlnevet és a kiterjesztést a szerver adja, így feltöltött fájl nem futhat le.
- Belépés nélkül bárki törölhet. Ha ez gond, kérd, hogy jelszóval védjem a feltöltést és a törlést.
- Az `api.php` elején állítható, hogy legfeljebb hány kép és zene tölthető fel (`MAX_IMAGES`, `MAX_TRACKS`).
