import { io, Socket } from "socket.io-client";

// Un seul socket pour toute l'app (menu, lobby, scènes Phaser), gardé tant que l'utilisateur reste connecté.
class SocketManager {
    private _socket: Socket | null = null;

    connect(): Socket {
        // On teste l'EXISTENCE, pas `connected` : pendant une coupure, socket.io se reconnecte tout seul.
        // Sinon chaque appel (MultiplayerSelect le fait à chaque rendu) créait un 2e socket → joueur en double.
        if (this._socket) return this._socket;

        // Ni URL ni auth : même origine que la page, donc le navigateur envoie le cookie httpOnly tout seul
        // (lu par game/socket/auth.ts). Transports par défaut : la WebSocket survit en onglet d'arrière-plan.
        this._socket = io();
        return this._socket;
    }

    get socket(): Socket {
        if (!this._socket) throw new Error("Socket not connected, call connect() after login");
        return this._socket;
    }

    get isConnected(): boolean {
        return this._socket?.connected ?? false;
    }

    // Id de CE socket donné par le serveur : sert à savoir "qui est moi" dans la liste des joueurs.
    get id(): string | undefined {
        return this._socket?.id;
    }

    disconnect(): void {
        this._socket?.disconnect();
        this._socket = null;
    }
}

export const socketManager = new SocketManager();
