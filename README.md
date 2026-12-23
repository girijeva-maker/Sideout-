# SIDEOUT — Volleyball Coach Suite

Česká webová aplikace pro volejbalové trenéry. Bez frameworků, bez placeného hostingu a bez backendu. Data se ukládají do `localStorage` v prohlížeči.

## Funkce

- **Přehled:** souhrn týmu, nejbližší zápas, poslední výsledky a týdenní program.
- **Taktická tabule:** volejbalové hřiště, přesouvání hráčů tažením myši nebo prstem, výběr hráče, rotace a taktické presety.
- **Tým a hráči:** soupiska, role, čísla dresů, dostupnost a individuální statistiky; přidání, úprava a odebrání hráče, kontrola duplicitních čísel.
- **Zápasy:** plánované i odehrané zápasy, úprava záznamů, výsledky a jednoduchý čítač vyhraných setů.
- **Tréninky:** plánování jednotek, délka, zaměření a poznámky.
- **Analýza:** týmové ukazatele a přehled hráčských statistik.
- **Trenérský plán:** knihovna cvičení s filtrováním, vlastní cvičení, skauting soupeřů a evidence docházky.
- **Data:** automatické ukládání v prohlížeči, export do JSON a import ze zálohy.
- **PWA:** možnost instalace na podporovaných zařízeních a základní offline cache.

## Spuštění lokálně

Stačí otevřít `index.html` v prohlížeči. Pro testování PWA/offline režimu spusť lokální server (např. VS Code Live Server), protože service worker vyžaduje HTTP/HTTPS.

## Publikování na GitHub Pages

1. Vytvoř nový GitHub repository.
2. Nahraj **všechny soubory z této složky** do kořenové složky repository.
3. Otevři **Settings → Pages**.
4. V části **Build and deployment** zvol **Deploy from a branch**.
5. Vyber větev `main` a složku `/ (root)`, pak ulož.
6. Po zveřejnění otevři adresu GitHub Pages, kterou GitHub zobrazí.

## První spuštění

Aplikace se otevře s ukázkovým týmem a demonstračními hráči, zápasy a tréninky, aby byly vidět všechny části rozhraní. V **Tým a hráči** uprav název klubu a nahraď ukázkovou soupisku skutečnými hráči. Ukázkové záznamy můžeš upravit nebo smazat.

## Důležité k ukládání dat

Aplikace nepoužívá účet ani cloudovou databázi. Každý prohlížeč a zařízení má vlastní uložená data. Pravidelně používej **Export dat**, aby sis vytvořil zálohu JSON. Import zálohy přepíše aktuální data v daném prohlížeči.

## Technologie

HTML, CSS a čistý JavaScript. Rozšíření trenérského plánu je v `extra.js`. Externě se načítá pouze font DM Sans / DM Mono; při nedostupném připojení se použije systémové písmo.
