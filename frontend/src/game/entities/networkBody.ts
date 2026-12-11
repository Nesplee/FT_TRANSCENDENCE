import Phaser from "phaser";

/**
 * Recale un sprite sur une position reçue du réseau. body.reset() ne convient pas : il ignore body.offset, et la hitbox
 * restait décalée pendant une frame. On refait donc le calcul de Phaser (updateFromGameObject) et on recale aussi
 * prev/prevFrame/autoFrame : sinon les tests de collision suivants voyaient l'ancienne position (ennemis dans les murs).
 */
export function setPositionByNetwork(sprite: Phaser.Physics.Arcade.Sprite, x: number, y: number): void {
    sprite.setPosition(x, y);

    const body = sprite.body as Phaser.Physics.Arcade.Body | null;
    if (!body)
        return;

    body.stop(); // vitesse/accélération à zéro : on vient de TÉLÉPORTER, pas de bouger physiquement
    body.updateFromGameObject();
    body.prev.copy(body.position);
    body.prevFrame.copy(body.position);
    // autoFrame existe à l'exécution (voir Body.reset() dans phaser/src/physics/arcade/Body.js)
    // mais n'est pas déclaré dans les types Phaser publics.
    (body as unknown as { autoFrame: Phaser.Math.Vector2 }).autoFrame.copy(body.position);
}

/**
 * Les hitbox de deux sprites se touchent-elles ? true si elles se chevauchent ou sont à moins de `margin` px (2),
 * false si elles sont séparées ou si un sprite n'a pas de hitbox. La marge est nécessaire : la collision Phaser
 * repousse le joueur PILE au bord de la hitbox (contact sans chevauchement).
 */
export function spritesTouch(a: Phaser.GameObjects.Sprite, b: Phaser.GameObjects.Sprite, margin = 2): boolean {
    const bodyA = a.body as Phaser.Physics.Arcade.Body | null;
    const bodyB = b.body as Phaser.Physics.Arcade.Body | null;
    if (!bodyA || !bodyB)
        return false;

    // Les deux hitbox, sous forme de rectangles.
    const rectA = new Phaser.Geom.Rectangle(bodyA.x, bodyA.y, bodyA.width, bodyA.height);
    const rectB = new Phaser.Geom.Rectangle(bodyB.x, bodyB.y, bodyB.width, bodyB.height);

    // B un peu plus gros (margin px de chaque côté) : un A collé pile contre B compte comme "touchant".
    Phaser.Geom.Rectangle.Inflate(rectB, margin, margin);

    // Phaser répond : est-ce que les deux rectangles se chevauchent ?
    return Phaser.Geom.Intersects.RectangleToRectangle(rectA, rectB);
}
