// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon: MapData = {
	"name": "dungeon",
	"cols": 30,
	"rows": 20,
	"collision": [
		"000001000000000000000000000000",
		"111110000000000000000000000010",
		"000000000000000000000000000010",
		"000000000000000000110000000000",
		"000000000000000000110000000000",
		"000000000000000000110000000000",
		"000000000000000000110000000000",
		"000000000000000000110000000000",
		"000000000000000000110000000000",
		"000011111111111111111110000000",
		"110011111111111111111110000000",
		"110000000000000000000001111111",
		"000000000000000000000001111111",
		"000000000000000000000001100000",
		"000000000000000000000001100000",
		"000000111111110000000001100000",
		"000000111111100000000001100000",
		"000000111111100000000001100000",
		"000000111111110000001001100000",
		"000000111111100000001001000000"
	],
	"objects": {
		"Interactive": [
			{
				"name": "door_switch_1",
				"type": "door_switch",
				"x": 646.21,
				"y": 34.52,
				"w": 42.5,
				"h": 52.07,
				"props": {
					"opened": false
				}
			},
			{
				"name": "switch_1",
				"type": "switch",
				"x": 346.82,
				"y": 179.49,
				"w": 22.88,
				"h": 27.27,
				"props": {
					"activated": false,
					"target": "door_switch_1"
				}
			},
			{
				"name": "door_1",
				"type": "door",
				"x": 453.33,
				"y": 569.3,
				"w": 27.08,
				"h": 30.7,
				"props": {}
			},
			{
				"name": "box_1",
				"type": "push_box",
				"x": 214.87,
				"y": 153.58,
				"w": 53.6,
				"h": 52.84,
				"props": {
					"pushable": true
				}
			}
		],
		"EnemySpawn": [
			{
				"name": "spawn_enemy_1",
				"type": "spawn_enemy",
				"x": 105.56,
				"y": 178.13,
				"w": 0,
				"h": 0,
				"props": {
					"dropChance": 4,
					"dropType": "heart",
					"hp": 3,
					"name_enemy": "woodman_1",
					"spawnable ": true,
					"speed": 80,
					"type_enemy": "woodman"
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "spawn_player_1",
				"type": "pop_player",
				"x": 465.56,
				"y": 547.5,
				"w": 0,
				"h": 0,
				"props": {
					"target": "door_1"
				}
			}
		]
	}
}
