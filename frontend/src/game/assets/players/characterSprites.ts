/**
 * File: characterSprites.ts
 *
 * Role: découvre automatiquement les spritesheets des personnages « format sheet par direction » (config :
 * ../../characters.ts) : ajouter un personnage = déposer son dossier, aucun import ici.
 *
 * Convention : assets/players/<key>_baked/<key>_<action>_<face>.png ; voir bake_spritesheets.py si les sources
 * sont irrégulières.
 */

// eager + "?url" : on veut l'URL finale de chaque image, pas le contenu du module ;
// import.meta.glob évite de lister les fichiers un par un.
const modules = import.meta.glob<string>("./*_baked/*.png", {
    eager: true,
    query: "?url",
    import: "default",
});

// [a-z0-9-]+ (pas juste [a-z0-9]+) : certaines clés contiennent un trait
// d'union (ex. "chun-li"), voir characters.ts.
const FILENAME_RE = /\/([a-z0-9-]+)_baked\/\1_([a-z]+)_([a-z]+)\.png$/;

// "<key>-<action>-<face>" (ex: "finn-idle-front") -> URL de l'image
export const CHARACTER_SPRITE_URLS: Record<string, string> = {};

for (const path in modules) {
    const match = FILENAME_RE.exec(path);
    if (!match) continue;
    const [, key, action, face] = match;
    CHARACTER_SPRITE_URLS[`${key}-${action}-${face}`] = modules[path];
}
