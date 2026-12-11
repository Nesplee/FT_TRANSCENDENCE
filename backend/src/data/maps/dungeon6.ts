// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon6.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon6: MapData = {
	"name": "dungeon6",
	"cols": 30,
	"rows": 20,
	"collision": [
		"000000000000000000000000100000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"111111111111000000001111111111",
		"111111111111000000001111111111",
		"001000000000000000000000000001",
		"000000000000000000000000000001",
		"000000000000000000000000000001",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"111100000000000000000000000000",
		"111100000000000000000000000000",
		"111100000000000000000000000000",
		"111100000000000000000000000000"
	],
	"objects": {
		"Interactive": [
			{
				"name": "door_1",
				"type": "door",
				"x": -0.61,
				"y": 149.32,
				"w": 28.48,
				"h": 31.36,
				"props": {}
			},
			{
				"name": "chest_1",
				"type": "chest",
				"x": 639.39,
				"y": 0,
				"w": 27.58,
				"h": 29.66,
				"props": {
					"dropType": "coin",
					"numberItem": 5,
					"opened": false
				}
			},
			{
				"name": "chest_2",
				"type": "chest",
				"x": 53.41,
				"y": 299.92,
				"w": 26.67,
				"h": 30.16,
				"props": {
					"dropType": "coin",
					"numberItem": 5,
					"opened": false
				}
			},
			{
				"name": "door_2",
				"type": "door",
				"x": 773.33,
				"y": 449.3,
				"w": 26.46,
				"h": 30.94,
				"props": {}
			},
			{
				"name": "door_3",
				"type": "door",
				"x": 160,
				"y": 570,
				"w": 27.71,
				"h": 30,
				"props": {}
			}
		],
		"PlayerSpawn": [
			{
				"name": "PlayerSpawn",
				"type": "",
				"x": 54.24,
				"y": 165,
				"w": 0,
				"h": 0,
				"props": {}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 265.56,
				"y": 152.19,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_1",
					"numberItem": 3,
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_2",
				"type": "spawn_enemy",
				"x": 521.94,
				"y": 154.06,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbork_2",
					"numberItem": 3,
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_3",
				"type": "spawn_enemy",
				"x": 248.61,
				"y": 417.5,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_3",
					"numberItem": 3,
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_4",
				"type": "spawn_enemy",
				"x": 416.11,
				"y": 561.88,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_horizontal",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_4",
					"numberItem": 3,
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_5",
				"type": "spawn_enemy",
				"x": 564.44,
				"y": 419.38,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_5",
					"numberItem": 3,
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			}
		]
	}
}
