// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon4.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon4: MapData = {
	"name": "dungeon4",
	"cols": 30,
	"rows": 20,
	"collision": [
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000"
	],
	"objects": {
		"Interactive": [
			{
				"name": "door_1",
				"type": "door",
				"x": 343.33,
				"y": 566.25,
				"w": 33.33,
				"h": 34.69,
				"props": {
					"opened": false
				}
			},
			{
				"name": "door_2",
				"type": "door",
				"x": 346.25,
				"y": -1.64,
				"w": 28.13,
				"h": 32.58,
				"props": {
					"opened": false
				}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 358.89,
				"y": 217.5,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "follow",
					"dropType": "coin",
					"hp": 18,
					"name_enemy": "dragon_1",
					"numberItem": 30,
					"spawnable ": true,
					"speed": 100,
					"type_attack": "dash",
					"type_attack_2": "fire",
					"type_enemy": "dragon"
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "PlayerSpawn",
				"type": "",
				"x": 362.22,
				"y": 515,
				"w": 0,
				"h": 0,
				"props": {}
			}
		]
	}
}
