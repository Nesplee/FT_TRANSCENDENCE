// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon9.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon9: MapData = {
	"name": "dungeon9",
	"cols": 40,
	"rows": 30,
	"collision": [
		"0010000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"1111111111110000000000110000000000000000",
		"1111111111110000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000000000000110000000000000000",
		"0000000000000011000000110000000000000000",
		"0000000000000011000000110000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000",
		"0000000000000011000000000000000000000000"
	],
	"objects": {
		"Interactive": [
			{
				"name": "chest_2",
				"type": "chest",
				"x": 160.61,
				"y": 0.68,
				"w": 26.97,
				"h": 28.98,
				"props": {
					"dropType": "coin",
					"numberItem": 5,
					"opened": false
				}
			},
			{
				"name": "chest_1",
				"type": "chest",
				"x": 53.54,
				"y": -0.23,
				"w": 26.88,
				"h": 30.23,
				"props": {
					"dropType": "coin",
					"numberItem": 5,
					"opened": false
				}
			},
			{
				"name": "door_1",
				"type": "door",
				"x": 0.42,
				"y": 450,
				"w": 27.92,
				"h": 31.88,
				"props": {}
			},
			{
				"name": "door_2",
				"type": "door",
				"x": 853.33,
				"y": 868.59,
				"w": 27.92,
				"h": 30.94,
				"props": {}
			},
			{
				"name": "switch_1",
				"type": "switch",
				"x": 106.97,
				"y": 149.49,
				"w": 23.18,
				"h": 28.13,
				"props": {
					"target": "chest_2",
					"target2": "spawn_enemy_4"
				}
			},
			{
				"name": "vase_1",
				"type": "vase",
				"x": 209.74,
				"y": 817.27,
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
				"name": "door_key_1",
				"type": "door_key",
				"x": 853.37,
				"y": 30.23,
				"w": 53.26,
				"h": 30,
				"props": {
					"opened": false
				}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_2",
				"type": "spawn_enemy",
				"x": 268.89,
				"y": 387.5,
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
				"name": "spawn_enemy_5",
				"type": "spawn_enemy",
				"x": 470,
				"y": 291.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_horizontal",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "gengar_2",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "gengar"
				}
			},
			{
				"name": "spawn_enemy_3",
				"type": "spawn_enemy",
				"x": 280,
				"y": 82.5,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "gengar_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "machamp"
				}
			},
			{
				"name": "spawn_enemy_6",
				"type": "spawn_enemy",
				"x": 560,
				"y": 797.5,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "wander",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "gengar_3",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "gengar"
				}
			},
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 234.45,
				"y": 685,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "machamp_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "machamp"
				}
			},
			{
				"name": "spawn_enemy_7",
				"type": "spawn_enemy",
				"x": 825.56,
				"y": 275,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_horizontal",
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
				"name": "spawn_enemy_8",
				"type": "spawn_enemy",
				"x": 824.45,
				"y": 436.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_horizontal",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "machamp_3",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "machamp"
				}
			},
			{
				"name": "spawn_enemy_9",
				"type": "spawn_enemy",
				"x": 851.11,
				"y": 696.25,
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
				"name": "spawn_enemy_4",
				"type": "spawn_enemy",
				"x": 326.67,
				"y": 161.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 3,
					"name_enemy": "machamp_2",
					"spawnable ": false,
					"speed": 80,
					"type_enemy": "machamp"
				}
			}
		]
	}
}
