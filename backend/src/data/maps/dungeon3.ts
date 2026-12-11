// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon3.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon3: MapData = {
	"name": "dungeon3",
	"cols": 30,
	"rows": 20,
	"collision": [
		"111111111111111111111111111111",
		"111111111111111111111111111111",
		"010000000001100000000000000000",
		"000000000001100000000000000000",
		"000000000001100000000000000000",
		"000000000001100000000000000000",
		"000000000001100000000000000000",
		"000000000001100000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000110000000000000000",
		"000000000000110000000000000000",
		"000000000000110000000000000000",
		"000000000000110000000000000000",
		"000000000000110000000000000000",
		"000000000000110000000000000000",
		"111111111111111111111111111111",
		"111111111111111111111111111111"
	],
	"objects": {
		"Interactive": [
			{
				"name": "door_1",
				"type": "door",
				"x": 773.49,
				"y": 269.15,
				"w": 26.36,
				"h": 30.68,
				"props": {
					"target": "dungeon2"
				}
			},
			{
				"name": "switch_1",
				"type": "switch",
				"x": 293.19,
				"y": 269.92,
				"w": 26.67,
				"h": 29.92,
				"props": {
					"target": "spawn_enemy_1, spawn_enemy_2, spawn_enemy_3, spawn_enemy_4, spawn_enemy_5, spawn_enemy_6",
					"target_2": "chest_2"
				}
			},
			{
				"name": "chest_1",
				"type": "chest",
				"x": 26.36,
				"y": 58.98,
				"w": 26.67,
				"h": 30,
				"props": {
					"dropType": "coin",
					"numberItem": 4,
					"opened": false
				}
			},
			{
				"name": "chest_2",
				"type": "chest",
				"x": 212.22,
				"y": 60,
				"w": 26.67,
				"h": 30,
				"props": {
					"dropType": "coin",
					"numberItem": 4,
					"opened": false
				}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 432.5,
				"y": 233.44,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_2",
				"type": "spawn_enemy",
				"x": 494.17,
				"y": 438.75,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_2",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_3",
				"type": "spawn_enemy",
				"x": 557.5,
				"y": 195.94,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_3",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_4",
				"type": "spawn_enemy",
				"x": 610,
				"y": 437.81,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_verticall",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_5",
				"type": "spawn_enemy",
				"x": 657.5,
				"y": 169.69,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_6",
				"type": "spawn_enemy",
				"x": 730,
				"y": 435,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "PlayerSpawn",
				"type": "",
				"x": 741.11,
				"y": 282.5,
				"w": 0,
				"h": 0,
				"props": {}
			}
		]
	}
}
