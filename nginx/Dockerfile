# Contexte de build : RACINE du dépôt (docker build -f nginx/Dockerfile .).

# ─── Étape 1 : build du frontend (React/Vite) → frontend/dist ───
FROM		node:22.23.3-slim AS frontend-build
WORKDIR		/app/frontend
COPY		frontend/package*.json ./
RUN			npm ci
COPY		frontend/ ./
RUN			npm run build
# Seules les images du jeu sont publiées, pas les scripts ni le code source du dossier.
RUN			mkdir /game-images \
			&& cd src/game/assets \
			&& find . -type f -name '*.png' -exec cp --parents {} /game-images \;

# ─── Étape 2 : nginx qui sert le build statique ───
FROM		nginx:1.30.6

# openssl : génère le certificat auto-signé au démarrage (docker-entrypoint.sh).
RUN			apt-get update && apt-get install -y \
			openssl --no-install-recommends \
			&& rm -rf /var/lib/apt/lists/*

# Retire la page d'accueil nginx en HTTP (:80) : seul https.conf (:443) est servi.
RUN			rm -f /etc/nginx/conf.d/default.conf

COPY		--from=frontend-build /app/frontend/dist /usr/share/nginx/html
# Phaser charge ces images par chemin texte, sans import : vite build ne les copie pas
# dans dist (404 en prod). On les republie au même chemin qu'en dev.
COPY		--from=frontend-build /game-images /usr/share/nginx/html/src/game/assets
COPY		nginx/https.conf /etc/nginx/conf.d/https.conf
# Remplacé par frontend-dev.conf (bind mount) en mode dev.
COPY		nginx/frontend-prod.conf /etc/nginx/frontend-location.conf

COPY		nginx/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN			chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT	["/usr/local/bin/docker-entrypoint.sh"]
CMD			["nginx", "-g", "daemon off;"]