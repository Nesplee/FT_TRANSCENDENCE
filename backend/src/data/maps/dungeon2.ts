// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon2.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon2: MapData = {
	"name": "dungeon2",
	"cols": 30,
	"rows": 20,
	"collision": [
		"000000000000000000000000000000",
		"001000000000000000000000000100",
		"001000000000000000000000000100",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"100000000000000000000000000000",
		"111111111111111101111111111111",
		"111111111111111101111111111111",
		"010000001111111101111111111111",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000",
		"000000000000000000000000000000"
	],
	"objects": {
		"Interactive": [
			{
				"name": "lever_1",
				"type": "lever",
				"x": 720.68,
				"y": 450.08,
				"w": 25.68,
				"h": 29.74,
				"props": {
					"activated": false,
					"target": "barred_door_1"
				}
			},
			{
				"name": "switch_1",
				"type": "switch",
				"x": 132.5,
				"y": 509.53,
				"w": 23.54,
				"h": 27.66,
				"props": {
					"activated": false,
					"frequence_spawn_enemy": 20,
					"target": "spawn_enemy_1, spawn_enemy_2, spawn_enemy_3"
				}
			},
			{
				"name": "barred_door_1",
				"type": "barred_door",
				"x": 426.59,
				"y": 420,
				"w": 27.2,
				"h": 59.78,
				"props": {
					"opened": false
				}
			},
			{
				"name": "door_1",
				"type": "door",
				"x": 319.7,
				"y": 569.32,
				"w": 27.27,
				"h": 30.85,
				"props": {
					"drop": ""
				}
			},
			{
				"name": "switch_2",
				"type": "switch",
				"x": 720.08,
				"y": 330.1,
				"w": 22.88,
				"h": 27.27,
				"props": {
					"activated": false,
					"target": "door_switch_1"
				}
			},
			{
				"name": "door_switch_1",
				"type": "door_switch",
				"x": 458.75,
				"y": 34.3,
				"w": 42.5,
				"h": 52.07,
				"props": {
					"opened": false
				}
			},
			{
				"name": "switch_2",
				"type": "switch",
				"x": 133.23,
				"y": 239.64,
				"w": 23.54,
				"h": 27.66,
				"props": {
					"activated": false,
					"frequence_spawn_enemy": 20,
					"target": "spawn_enemy_7, spawn_enemy_8, spawn_enemy_9"
				}
			},
			{
				"name": "box_1",
				"type": "push_box",
				"x": 613.2,
				"y": 71.08,
				"w": 53.6,
				"h": 52.84,
				"props": {
					"pushable": true
				}
			},
			{
				"name": "chest_1",
				"type": "chest",
				"x": 26.67,
				"y": 449.49,
				"w": 26.97,
				"h": 30.85,
				"props": {
					"dropType": "coin",
					"numberItem": 4,
					"opened": false
				}
			},
			{
				"name": "door_2",
				"type": "door",
				"x": 0.81,
				"y": 208.95,
				"w": 27.27,
				"h": 30.85,
				"props": {
					"drop": ""
				}
			},
			{
				"name": "lever_2",
				"type": "lever",
				"x": 506.88,
				"y": 389.3,
				"w": 26.46,
				"h": 31.41,
				"props": {
					"activated": false,
					"target": "barred_door_1"
				}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 255,
				"y": 501.56,
				"w": 0,
				"h": 0,
				"props": {
					"dropChance": 4,
					"dropType": "heart",
					"hp": 3,
					"name_enemy": "woodman_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "woodman"
				}
			},
			{
				"name": "spawn_enemy_2",
				"type": "spawn_enemy",
				"x": 261.95,
				"y": 536.25,
				"w": 0,
				"h": 0,
				"props": {
					"dropChance": 4,
					"dropType": "heart",
					"hp": 3,
					"name_enemy": "woodman_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "woodman"
				}
			},
			{
				"name": "spawn_enemy_3",
				"type": "spawn_enemy",
				"x": 262.5,
				"y": 592.5,
				"w": 0,
				"h": 0,
				"props": {
					"dropChance": 4,
					"dropType": "heart",
					"hp": 3,
					"name_enemy": "woodman_1",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "woodman"
				}
			},
			{
				"name": "spawn_enemy_4",
				"type": "spawn_enemy",
				"x": 141.67,
				"y": 151.88,
				"w": 0,
				"h": 0,
				"props": {
					"  ": "",
					"behaviour": "patrol",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_5",
				"type": "spawn_enemy",
				"x": 495.83,
				"y": 181.88,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_2",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_6",
				"type": "spawn_enemy",
				"x": 285,
				"y": 318.75,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_3",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_8",
				"type": "spawn_enemy",
				"x": 265,
				"y": 158.44,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_5",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_7",
				"type": "spawn_enemy",
				"x": 435,
				"y": 311.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_4",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			},
			{
				"name": "spawn_enemy_9",
				"type": "spawn_enemy",
				"x": 177.5,
				"y": 355.31,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol",
					"dropChance": 4,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "bat_6",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "bat"
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "spawn_player_1",
				"type": "pop_player",
				"x": 336.67,
				"y": 544.69,
				"w": 0,
				"h": 0,
				"props": {
					"target": "door_1"
				}
			}
		]
	}
}
