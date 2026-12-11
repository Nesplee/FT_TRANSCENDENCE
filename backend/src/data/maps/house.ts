// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/house.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const house: MapData = {
	"name": "house",
	"cols": 15,
	"rows": 10,
	"collision": [
		"000000000010000",
		"110000000011111",
		"110000000001110",
		"110000000000000",
		"000000000000000",
		"000000000000000",
		"000000000000000",
		"000000000000000",
		"100000000000001",
		"100000000000001"
	],
	"objects": {
		"Interactive": [
			{
				"name": "door_1",
				"type": "door",
				"x": 266.18,
				"y": 269.41,
				"w": 26.52,
				"h": 29.92,
				"props": {}
			}
		],
		"PlayerSpawn": [
			{
				"name": "spawn_player_1",
				"type": "spawn_player",
				"x": 102.22,
				"y": 81.88,
				"w": 0,
				"h": 0,
				"props": {
					"facing": "right"
				}
			},
			{
				"name": "spawn_player_2",
				"type": "spawn_player",
				"x": 278.89,
				"y": 220.63,
				"w": 0,
				"h": 0,
				"props": {}
			}
		],
		"NpcSpawn": [
			{
				"name": "npc_spawn_1",
				"type": "npc_spawn",
				"x": 147.92,
				"y": 81.56,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "idle",
					"facing": "left",
					"speed": 40,
					"type_npc": "princess"
				}
			}
		]
	}
}
