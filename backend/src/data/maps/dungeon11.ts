// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon11.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon11: MapData = {
	"name": "dungeon11",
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
				"x": 373.33,
				"y": 569.77,
				"w": 26.67,
				"h": 30.35,
				"props": {}
			},
			{
				"name": "door_2",
				"type": "door",
				"x": 373.33,
				"y": -0.06,
				"w": 26.61,
				"h": 30.06,
				"props": {
					"opened": false
				}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 380.83,
				"y": 206.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "follow",
					"dropType": "coin",
					"hp": 20,
					"name_enemy": "angel_1",
					"numberItem": 35,
					"spawnable ": true,
					"speed": 100,
					"type_attack": "dash",
					"type_attack_2": "teleport",
					"type_attack_3": "tornado",
					"type_attack_4": "light",
					"type_enemy": "angel"
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "spawn_player_1",
				"type": "spawn_player",
				"x": 385.83,
				"y": 534.38,
				"w": 0,
				"h": 0,
				"props": {}
			}
		]
	}
}
