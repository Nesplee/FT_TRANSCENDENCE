// FICHIER GÉNÉRÉ par backend/scripts/sim/gen-map-data.js à partir de
// frontend/src/game/maps/dungeon5.json. NE PAS MODIFIER À LA MAIN : relancer
//     node backend/scripts/sim/gen-map-data.js
import type { MapData } from '../../sim/world/types'

export const dungeon5: MapData = {
	"name": "dungeon5",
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
		"ExitSpawn": [
			{
				"name": "",
				"type": "",
				"x": 360.83,
				"y": 31.88,
				"w": 0,
				"h": 0,
				"props": {}
			}
		],
		"Interactive": [
			{
				"name": "door_1",
				"type": "",
				"x": 346.67,
				"y": 569.65,
				"w": 26.77,
				"h": 30.59,
				"props": {
					"opened": false
				}
			}
		],
		"NpcSpawn": [
			{
				"name": "npc_spawn_1",
				"type": "npc_spawn",
				"x": 363.33,
				"y": 235,
				"w": 0,
				"h": 0,
				"props": {
					"behaviour": "wander",
					"facing": "down",
					"interactable": true,
					"name_npc": "bubblegum",
					"quest": "rescue",
					"speed": 40,
					"type_npc": "princess",
					"wanderRadius": 80
				}
			}
		],
		"PlayerSpawn": [
			{
				"name": "player_spawn_1",
				"type": "",
				"x": 359.69,
				"y": 544.22,
				"w": 0,
				"h": 0,
				"props": {}
			}
		]
	}
}
