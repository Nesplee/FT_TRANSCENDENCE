
  backend/                                 LE SERVEUR : il calcule et enregistre
  ├── prisma/schema.prisma                 plan des tables Match, MatchStat, Stat
  └── src/
      ├── sim/world/combat/combat.ts       détecte les coups, produit les événements
      ├── game/                            pendant la partie
      │   ├── sim/session.ts               événements → compteurs (creditHit)
      │   ├── party/
      │   │   ├── stats.ts                 outils sur les compteurs en mémoire
      │   │   ├── death.ts                 compte les morts
      │   │   └── lifecycle.ts             fin de run : quand enregistrer
      │   └── handlers/
      │       ├── world.ts                 changement de salle, chrono, victoire
      │       ├── connection.ts            départs et déconnexions
      │       └── stats.ts                 répond à la touche H et au récap
      └── api/stats/                       calculs, base de données, menus
          ├── score.ts                     la formule et le barème
          ├── achievements.ts              les paliers des succès
          ├── match.service.ts             écrit et lit la base
          ├── stats.controller.ts          vérifie les demandes
          └── stats.ts                     liste des routes

  frontend/src/                            LE NAVIGATEUR : il affiche
  ├── game/                                pendant la partie
  │   ├── network/GameSync.ts              envoie et reçoit les messages socket
  │   ├── ui/MatchStatsScreen.ts           tableau de stats en jeu
  │   └── ui/AchievementToast.ts           pastille « succès débloqué »
  ├── modals/
  │   ├── LeaderboardModal.tsx             fenêtre Statistics
  │   └── MatchHistoryModal.tsx            fenêtre d'historique
  ├── components/
  │   ├── AchievementsPanel.tsx            panneau des succès
  │   └── home/LeaderboardBoard.tsx        classement de la page d'accueil
  └── lib/achievementIcons.ts              dessins et copie des paliers
