// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon8.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon8: MapData = {
	"name": "dungeon8",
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
		"000000000000001100000000000000",
		"100000000000001100000000000000",
		"111111011111111100000000000000",
		"111111011111111100000000000000",
		"111111011111111100000000000000",
		"000000000000001100000000000000",
		"000000000000001100000000000000",
		"000000000000001100000000000000",
		"000000000000001100000000000000",
		"000000000000001100001000001110",
		"000000000000001100000000001110",
		"000000000000001100000000001110"
	],
	"objects": {
		"Interactive": [
			{
				"name": "door_1",
				"type": "door",
				"x": 1.11,
				"y": 509.38,
				"w": 26.67,
				"h": 33.75,
				"props": {}
			},
			{
				"name": "door_2",
				"type": "door",
				"x": 773.23,
				"y": 150.12,
				"w": 26.67,
				"h": 30.12,
				"props": {}
			},
			{
				"name": "lever_1",
				"type": "lever",
				"x": 320,
				"y": 358.98,
				"w": 26.06,
				"h": 31.02,
				"props": {
					"activated": false,
					"target": "barred_door_1"
				}
			},
			{
				"name": "lever_2",
				"type": "lever",
				"x": 1.52,
				"y": 269.49,
				"w": 26.06,
				"h": 31.02,
				"props": {
					"activated": false,
					"target": "barred_door_1"
				}
			},
			{
				"name": "switch_1",
				"type": "switch",
				"x": 318.49,
				"y": 536.97,
				"w": 26.67,
				"h": 29.92,
				"props": {
					"target": "chest_1"
				}
			},
			{
				"name": "chest_1",
				"type": "chest",
				"x": 79.13,
				"y": 390.52,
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
				"x": 531.77,
				"y": 510.17,
				"w": 27.58,
				"h": 29.66,
				"props": {
					"dropType": "coin",
					"numberItem": 5,
					"opened": false
				}
			},
			{
				"name": "vase_1",
				"type": "vase",
				"x": 186.56,
				"y": 30,
				"w": 27.19,
				"h": 30.47,
				"props": {
					"broken": false,
					"dropType": "heart",
					"numberItem": 1,
					"spawnable": true
				}
			},
			{
				"name": "barred_door_1",
				"type": "barred_door",
				"x": 160,
				"y": 329.53,
				"w": 27.08,
				"h": 60.7,
				"props": {
					"opened": false
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "PlayerSpawn",
				"type": "",
				"x": 66.67,
				"y": 526.88,
				"w": 0,
				"h": 0,
				"props": {}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 69.44,
				"y": 142.5,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_2",
				"type": "spawn_enemy",
				"x": 303.33,
				"y": 133.13,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_2",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_4",
				"type": "spawn_enemy",
				"x": 505.56,
				"y": 393.75,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_horizontal",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_3",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_3",
				"type": "spawn_enemy",
				"x": 566.67,
				"y": 111.88,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "wander",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "electrode_2",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "electrode"
				}
			},
			{
				"name": "spawn_enemy_5",
				"type": "spawn_enemy",
				"x": 720,
				"y": 436.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_horizontal",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "arbok_4",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "arbok"
				}
			},
			{
				"name": "spawn_enemy_6",
				"type": "spawn_enemy",
				"x": 260.56,
				"y": 430,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "wander",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "electrode_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "electrode"
				}
			},
			{
				"name": "spawn_enemy_7",
				"type": "spawn_enemy",
				"x": 217.78,
				"y": 555,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "wander",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "electrode_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "electrode"
				}
			}
		]
	}
}
