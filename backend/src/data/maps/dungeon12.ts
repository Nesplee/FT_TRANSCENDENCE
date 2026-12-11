// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon12.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon12: MapData = {
	"name": "dungeon12",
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
				"x": 346.67,
				"y": 570,
				"w": 26.67,
				"h": 30,
				"props": {}
			}
		],
		"NpcSpawn": [
			{
				"name": "npc_spawn_1",
				"type": "princess",
				"x": 360,
				"y": 250.31,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "idle",
					"facing": "down",
					"interactable": true,
					"name_npc": "daisy",
					"quest": "rescue",
					"speed": 40,
					"type_npc": "princess"
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "spawn_player_1",
				"type": "spawn_player",
				"x": 358.33,
				"y": 515.63,
				"w": 0,
				"h": 0,
				"props": {}
			}
		],
		"ExitSpawn": [
			{
				"name": "",
				"type": "",
				"x": 360.83,
				"y": 48.75,
				"w": 0,
				"h": 0,
				"props": {}
			}
		]
	}
}
