import Phaser from 'phaser';
import './style.css';

const WORLD_WIDTH = 1024;
const WORLD_HEIGHT = 768;
const TILE = 16;

class Meadow extends Phaser.Scene {
  create() {
    const random = new Phaser.Math.RandomDataGenerator(['pine-creek']);
    const ground = this.add.graphics();
    const grass = [0x739653, 0x789b56, 0x759954, 0x7c9f58];

    for (let y = 0; y < WORLD_HEIGHT; y += TILE) {
      for (let x = 0; x < WORLD_WIDTH; x += TILE) {
        const bank = 650 + Math.round(Math.sin(y / 84) * 3) * TILE;
        const water = x >= bank && x < bank + 64;
        const bridge = y >= 352 && y < 400 && x >= bank - TILE && x < bank + 80;
        const path = Math.abs(y - 368) < 24 || (x >= 192 && x < 224 && y < 368);
        ground.fillStyle(bridge ? 0xa46d43 : water ? 0x427f97 : path ? 0xc4a373 : random.pick(grass));
        ground.fillRect(x, y, TILE, TILE);
        if (bridge) {
          ground.fillStyle(0x71482f);
          ground.fillRect(x, y, TILE, 1);
          ground.fillRect(x, y + 8, TILE, 1);
        } else if (water) {
          ground.fillStyle(0x65a1b1);
          ground.fillRect(x + random.between(1, 9), y + 9, 5, 1);
          this.addBlock(x, y, TILE, TILE);
        } else if (!path && random.frac() < 0.42) {
          ground.fillStyle(random.pick([0x547845, 0x9cb46b, 0xe4c979]));
          ground.fillRect(x + 5, y + 9, 3, 1);
          ground.fillRect(x + 6, y + 7, 1, 3);
        }
      }
    }

    for (let i = 0; i < 160; i += 1) {
      const x = random.between(24, WORLD_WIDTH - 24);
      const y = random.between(32, WORLD_HEIGHT - 24);
      if (Math.abs(y - 375) < 40 || (x > 558 && x < 782) || (x > 170 && x < 250)) continue;
      const tree = this.add.graphics().setDepth(y);
      tree.fillStyle(0x526d42).fillRect(x - 8, y - 3, 20, 5);
      tree.fillStyle(0x65503a).fillRect(x - 2, y - 11, 4, 12);
      tree.fillStyle(0x315c45).fillRect(x - 10, y - 24, 20, 16);
      tree.fillRect(x - 6, y - 29, 12, 23);
      tree.fillStyle(0x477855).fillRect(x - 7, y - 22, 13, 10);
      tree.fillRect(x - 4, y - 26, 7, 13);
      tree.fillStyle(0x659160).fillRect(x - 4, y - 24, 5, 3);
      this.addBlock(x - 5, y - 6, 10, 7);
    }

    const sprite = this.make.graphics({ add: false });
    sprite.fillStyle(0x293443).fillRect(3, 8, 8, 11);
    sprite.fillStyle(0x746455).fillRect(3, 17, 3, 3).fillRect(8, 17, 3, 3);
    sprite.fillStyle(0xc66b52).fillRect(2, 9, 10, 6);
    sprite.fillStyle(0xf0c092).fillRect(4, 4, 6, 6);
    sprite.fillStyle(0x5d4138).fillRect(3, 2, 8, 4);
    sprite.fillStyle(0xe89065).fillRect(3, 10, 5, 2);
    sprite.generateTexture('explorer', 14, 20);
    sprite.destroy();

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.player = this.physics.add.sprite(208, 352, 'explorer').setCollideWorldBounds(true);
    this.player.body.setSize(9, 7).setOffset(2, 12);
    this.physics.add.collider(this.player, this.obstacles);
    this.arrows = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');
    this.input.keyboard.addCapture('W,A,S,D');

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);
  }

  addBlock(x, y, width, height) {
    this.obstacles ??= this.physics.add.staticGroup();
    const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
    this.obstacles.add(zone);
  }

  update() {
    const { arrows, keys, player } = this;
    const x = Number(arrows.right.isDown || keys.D.isDown) - Number(arrows.left.isDown || keys.A.isDown);
    const y = Number(arrows.down.isDown || keys.S.isDown) - Number(arrows.up.isDown || keys.W.isDown);
    player.body.velocity.set(x, y).normalize().scale(105);
    player.setDepth(player.y + 9);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 480,
  height: 288,
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade' },
  scene: Meadow,
});
