# ft_transcendence - commandes
#
#   make / make up   lance la PRODUCTION (images construites, en arrière-plan)
#   make dev         lance le DÉVELOPPEMENT (code monté, rechargement à chaud)
#   make down        arrête tout (base de données et avatars conservés)
#   make re          down puis up
#   make logs        affiche les logs en direct (Ctrl+C pour quitter)
#   make ps          état des conteneurs
#   make url         affiche l'adresse du jeu
#   make clean       DANGER : supprime aussi la base et les avatars
#
# Variables (calculées automatiquement) :
#   HOST_IP     IP de la machine sur le réseau local (pour y jouer depuis un autre appareil)
#   HTTPS_PORT  port du jeu, lu dans .env (8443 par défaut)

# Fichiers compose : la production, plus le montage Let's Encrypt si (et seulement
# si) un domaine est configuré et que le dossier Let's Encrypt existe (voir plus bas).
COMPOSE_FILES = -f docker-compose.yml $(LE_FILE)
COMPOSE = docker compose $(COMPOSE_FILES)

# Développement : surcharge qui monte le code et active le rechargement à chaud.
COMPOSE_DEV = docker compose $(COMPOSE_FILES) -f docker-compose.dev.yml

# Ordre des tentatives : macOS (en0, en1), WSL, Linux, sinon localhost.
# Sous WSL2, `hostname -I` donne l'IP interne de WSL, injoignable depuis le réseau
# local : on demande donc à Windows (powershell.exe) l'IP de sa carte connectée.
# Tests successifs plutôt qu'une chaîne de "||" : powershell.exe peut réussir sans
# rien afficher, et HOST_IP resterait vide. ($$ = un "$" pour le shell, pas pour Make.)
HOST_IP := $(shell \
	ip=$$(ipconfig getifaddr en0 2>/dev/null); \
	[ -z "$$ip" ] && ip=$$(ipconfig getifaddr en1 2>/dev/null); \
	[ -z "$$ip" ] && command -v powershell.exe >/dev/null 2>&1 && ip=$$(powershell.exe -NoProfile -Command \
		"(Get-NetIPConfiguration | Where-Object { \$$_.IPv4DefaultGateway -ne \$$null -and \$$_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress" \
		2>/dev/null | tr -d '\r\n'); \
	[ -z "$$ip" ] && ip=$$(hostname -I 2>/dev/null | awk '{print $$1}'); \
	[ -z "$$ip" ] && ip=localhost; \
	echo $$ip)

# 8443 par défaut : à 42, un port < 1024 comme 443 ne peut pas être ouvert.
HTTPS_PORT := $(or $(shell sed -n 's/^HTTPS_PORT="\{0,1\}\([0-9]*\)"\{0,1\}.*/\1/p' .env 2>/dev/null),8443)

# Domaine (lu dans .env) et dossier Let's Encrypt de l'hôte. Le dossier n'est monté
# dans nginx que si DOMAIN est défini ET que le dossier existe.
DOMAIN := $(shell sed -n 's/^DOMAIN="\{0,1\}\([^"]*\)"\{0,1\}.*/\1/p' .env 2>/dev/null)
LETSENCRYPT_DIR ?= /etc/letsencrypt
export LETSENCRYPT_DIR
LE_FILE := $(if $(and $(DOMAIN),$(wildcard $(LETSENCRYPT_DIR))),-f docker-compose.letsencrypt.yml)

# Crée .env s'il n'existe pas, avec JWT_SECRET et mot de passe Postgres aléatoires
# (les valeurs d'exemple sont publiques). Reste à remplir : MAILTRAP_TOKEN et GITHUB_*.
.env:
	@echo "Pas de .env : création depuis .env.example avec des secrets aléatoires."
	@umask 077; jwt=$$(openssl rand -hex 32); pg=$$(openssl rand -hex 16); \
	sed -e "s|^JWT_SECRET=.*|JWT_SECRET=\"$$jwt\"|" -e "s|your_password|$$pg|g" .env.example > .env
	@chmod 600 .env

# HOST_IP est transmis à nginx pour que son certificat couvre l'IP du réseau local.
# --remove-orphans : supprime les conteneurs de services retirés du compose.
up: .env
	HOST_IP=$(HOST_IP) HTTPS_PORT=$(HTTPS_PORT) $(COMPOSE) up --build -d --remove-orphans
	@$(MAKE) --no-print-directory url

dev: .env
	HOST_IP=$(HOST_IP) HTTPS_PORT=$(HTTPS_PORT) $(COMPOSE_DEV) up --build -d --remove-orphans
	@$(MAKE) --no-print-directory url

url:
	@echo ""
	@echo "  │  URL Server  : https://$(HOST_IP):$(HTTPS_PORT)"
	@echo ""

down:
	$(COMPOSE) down --remove-orphans

logs:
	$(COMPOSE) logs -f

re: down up

ps:
	$(COMPOSE) ps

clean:
	@printf "⚠️  WARNING: This will delete the database and all accounts! Are you sure? [y/N] "; \
	read ans; \
	if [ "$$ans" = "y" ] || [ "$$ans" = "Y" ]; then \
		echo "Proceeding with database deletion..."; \
		$(COMPOSE) down -v --remove-orphans; \
	else \
		echo "Clean aborted. Your database is safe."; \
	fi

# Ces cibles sont des commandes, pas des fichiers à produire.
.PHONY: up dev down logs clean re ps url
