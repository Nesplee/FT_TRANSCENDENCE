// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon10.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon10: MapData = {
	"name": "dungeon10",
	"cols": 32,
	"rows": 20,
	"collision": [
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"00000000000000000000000000000000",
		"01000000000000000000000000000010",
		"01000000000000000000000000000010"
	],
	"objects": {
		"Interactive": [
			{
				"name": "chest_gold_1",
				"type": "chest_gold",
				"x": 400.25,
				"y": 270.24,
				"w": 26.36,
				"h": 30.17,
				"props": {
					"dropType": "key",
					"numberItem": 1,
					"opened": false
				}
			},
			{
				"name": "door_1",
				"type": "door",
				"x": 399.69,
				"y": 0.23,
				"w": 26.88,
				"h": 30,
				"props": {}
			}
		],
		"PlayerSpawn": [
			{
				"name": "spawn_player_1",
				"type": "spawn_player",
				"x": 413.33,
				"y": 129.38,
				"w": 0,
				"h": 0,
				"props": {}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 117.5,
				"y": 326.25,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 5,
					"name_enemy": "steelix_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "steelix"
				}
			},
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 735,
				"y": 310.31,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "patrol_vertical",
					"dropChance": 6,
					"dropType": "coin",
					"hp": 5,
					"name_enemy": "steelix_2",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "steelix"
				}
			}
		]
	}
}
