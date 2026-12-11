#!/usr/bin/env node
/**
 * gen-map-data.js, génère backend/src/data/maps/<nom>.ts à partir des cartes
 * Tiled du jeu (frontend/src/game/maps/*.json).
 *
 * La simulation serveur (backend/src/sim) a besoin de la grille de collision,
 * des points d'apparition et des portes de chaque carte. Le build Docker du
 * backend n'a pas accès à frontend/ : on commite donc les fichiers générés.
 *
 *     node backend/scripts/sim/gen-map-data.js
 *
 * À relancer après TOUTE modification d'une carte (les fichiers générés ne se mettent pas à jour tout seuls).
 *
 * Conversions : mêmes que frontend/src/game/maps/mapUtils.ts, un pixel source
 * Tiled (tuile de 16 px) vaut 800/480 px en X et 600/320 px en Y dans le monde.
 *
 * Étapes, pour chaque carte :
 *   1. lire le JSON Tiled et mettre ses calques à plat ;
 *   2. en tirer la grille de collision, l'eau, les portes et les objets ;
 *   3. écrire le fichier TypeScript correspondant.
 */
const fs   = require('fs');
const path = require('path');

const TILED_MAPS_DIR = path.resolve(__dirname, '../../../frontend/src/game/maps');
const OUTPUT_DIR     = path.resolve(__dirname, '../../src/data/maps');

// nom du fichier de sortie -> carte Tiled
const TARGETS = { dungeon: 'dungeon', dungeon2: 'dungeon2', dungeon3: 'dungeon3', dungeon6: 'dungeon6', dungeon8: 'dungeon8', dungeon10: 'dungeon10', dungeon4: 'dungeon4', dungeon9: 'dungeon9', dungeon11: 'dungeon11', dungeon5: 'dungeon5', dungeon7: 'dungeon7', dungeon12: 'dungeon12', village: 'village', house: 'house' };

// Taille d'une tuile dans Tiled (pixels source), et d'une rangée de tuiles côté serveur (pixels monde).
const TILED_TILE_SIZE  = 16;
const WORLD_ROW_HEIGHT = 600 / 20;
// Un pixel source Tiled → pixels monde, pour une carte de donjon (30×20 tuiles affichées en 800×600).
const SCALE_X = 800 / (30 * TILED_TILE_SIZE);
const SCALE_Y = 600 / (20 * TILED_TILE_SIZE);

// Village : 50×50 tuiles à l'échelle 800/480 en X ET en Y (MainScene.V_SCALE), pas à celle des donjons 30×20.
// Ses objets ont donc une échelle Y propre et sa grille est vide (pas d'ennemis, murs gérés par le client).
const SPECIAL_CASES = { village: { scaleY: SCALE_X, emptyCollision: true } };

/** Arrondit à 2 décimales (les fichiers générés restent lisibles). */
const roundToCents = value => Math.round(value * 100) / 100;

/** Tiled range ses calques dans des groupes imbriqués : rend la liste à plat de tous les calques. */
function flattenLayers(layers, flatLayers = []) {
	for (const layer of layers) {
		if (layer.type === 'group') flattenLayers(layer.layers ?? [], flatLayers);
		else flatLayers.push(layer);
	}
	return flatLayers;
}

/** Propriétés personnalisées d'un objet Tiled : de [{ name, value }, ...] vers { name: value, ... }. */
function readProperties(tiledObject) {
	return Object.fromEntries((tiledObject.properties ?? []).map(property => [property.name, property.value]));
}

/**
 * Transforme les données d'un calque de tuiles (un tableau à plat, rangée après rangée) en une chaîne
 * par rangée : '1' si la tuile existe (numéro non nul), '0' sinon.
 */
function tilesToRowStrings(tileData, cols, rows) {
	return Array.from({ length: rows }, (_, row) =>
		Array.from({ length: cols }, (_, col) => (tileData[row * cols + col] ? '1' : '0')).join(''));
}

/** Objets de chaque calque d'objets, convertis en coordonnées monde. Les objets masqués dans Tiled sont ignorés. */
function extractObjects(layers, scaleY) {
	const objectsByLayer = {};
	for (const layer of layers.filter(candidate => candidate.type === 'objectgroup')) {
		const visibleObjects = (layer.objects ?? []).filter(tiledObject => tiledObject.visible !== false);
		objectsByLayer[layer.name] = visibleObjects.map(tiledObject => ({
			name: tiledObject.name ?? '',
			type: tiledObject.type ?? '',
			x: roundToCents(tiledObject.x * SCALE_X),
			y: roundToCents(tiledObject.y * scaleY),
			w: roundToCents((tiledObject.width ?? 0) * SCALE_X),
			h: roundToCents((tiledObject.height ?? 0) * scaleY),
			props: readProperties(tiledObject),
			// Polygone (zone de monture du donjon 7) : points ABSOLUS en coordonnées monde.
			...(tiledObject.polygon
				? { poly: tiledObject.polygon.map(point => [roundToCents((tiledObject.x + point.x) * SCALE_X), roundToCents((tiledObject.y + point.y) * scaleY)]) }
				: {}),
		}));
	}
	return objectsByLayer;
}

/** Génère le fichier d'UNE carte. */
function generateMap(outputName, tiledFileName) {
	const tiledMap = JSON.parse(fs.readFileSync(path.join(TILED_MAPS_DIR, `${tiledFileName}.json`), 'utf8'));
	const layers   = flattenLayers(tiledMap.layers);
	const special  = SPECIAL_CASES[outputName] ?? {};
	const scaleY   = special.scaleY ?? SCALE_Y;
	const cols     = tiledMap.width;
	// Village : assez de rangées de 30 px pour couvrir sa hauteur réelle (50 × 16 × SCALE_X px).
	const rows = special.emptyCollision
		? Math.ceil((tiledMap.height * TILED_TILE_SIZE * scaleY) / WORLD_ROW_HEIGHT)
		: tiledMap.height;

	const findTileData = layerName => layers.find(layer => layer.name === layerName && layer.type === 'tilelayer')?.data;

	const solidTiles = special.emptyCollision ? [] : (findTileData('Collision') ?? []);
	const collision  = tilesToRowStrings(solidTiles, cols, rows);
	// Calque "Water" (donjon 7) : une tuile non nulle est de l'EAU ; le reste est la terre.
	const waterTiles = findTileData('Water');
	const water      = waterTiles ? tilesToRowStrings(waterTiles, cols, rows) : undefined;

	const objects    = extractObjects(layers, scaleY);

	const mapData = { name: outputName, cols, rows, collision, ...(water ? { water } : {}), objects };
	const fileContent = `// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/${tiledFileName}.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const ${outputName}: MapData = ${JSON.stringify(mapData, null, '\t')}
`;
	fs.writeFileSync(path.join(OUTPUT_DIR, `${outputName}.ts`), fileContent);

	const solidTileCount = solidTiles.filter(Boolean).length;
	console.log(`${outputName}: ${cols}x${rows}, ${solidTileCount} tuiles pleines${water ? ', eau' : ''}`);
}

/** Index : tous les fichiers générés, par nom. */
function generateIndex(generatedNames) {
	const importLines = generatedNames.map(name => `import { ${name} } from './${name}'`).join('\n');
	fs.writeFileSync(path.join(OUTPUT_DIR, 'index.ts'), `// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js, voir ce script.
import type { MapData } from '../../sim/world/types'
${importLines}

export const MAPS: Record<string, MapData> = { ${generatedNames.join(', ')} }
`);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const generatedNames = [];
for (const [outputName, tiledFileName] of Object.entries(TARGETS)) {
	generateMap(outputName, tiledFileName);
	generatedNames.push(outputName);
}
generateIndex(generatedNames);
