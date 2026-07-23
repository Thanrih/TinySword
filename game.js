const ASSET_ROOT = "Tiny Swords (Free Pack)";
const WORLD_SIZE = 4600;
const TILE_SIZE = 32;

const gameState = {
  elapsed: 0,
  kills: 0,
  level: 1,
  xp: 0,
  nextXp: 18,
  wave: 1,
  paused: false,
  gameOver: false,
};

const playerStats = {
  maxHp: 100,
  hp: 100,
  speed: 205,
  damage: 22,
  fireRate: 430,
  projectileSpeed: 520,
  projectileLife: 520,
  pierce: 1,
  magnet: 80,
  regen: 0,
};

const UPGRADES = [
  {
    title: "Lammina afiada",
    body: "+8 de dano",
    icon: "Icon_01.png",
    apply: () => {
      playerStats.damage += 8;
    },
  },
  {
    title: "Passos leves",
    body: "+18 de velocidade",
    icon: "Icon_03.png",
    apply: () => {
      playerStats.speed += 18;
    },
  },
  {
    title: "Ritmo de batalha",
    body: "Ataques 12% mais rapidos",
    icon: "Icon_05.png",
    apply: () => {
      playerStats.fireRate = Math.max(130, playerStats.fireRate * 0.88);
    },
  },
  {
    title: "Vitalidade",
    body: "+20 vida maxima e cura",
    icon: "Icon_07.png",
    apply: () => {
      playerStats.maxHp += 20;
      playerStats.hp = Math.min(playerStats.maxHp, playerStats.hp + 30);
    },
  },
  {
    title: "Golpe pesado",
    body: "+1 perfuracao",
    icon: "Icon_10.png",
    apply: () => {
      playerStats.pierce += 1;
    },
  },
  {
    title: "Instinto",
    body: "Orbes de XP atraidos de longe",
    icon: "Icon_12.png",
    apply: () => {
      playerStats.magnet += 45;
    },
  },
];

class RoguelikeScene extends Phaser.Scene {
  constructor() {
    super("roguelike");
  }

  preload() {
    this.load.spritesheet("hero-idle", `${ASSET_ROOT}/Units/Blue Units/Archer/Archer_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet("hero-run", `${ASSET_ROOT}/Units/Blue Units/Archer/Archer_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet("hero-attack", `${ASSET_ROOT}/Units/Blue Units/Archer/Archer_Shoot.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet("enemy-pawn", `${ASSET_ROOT}/Units/Red Units/Pawn/Pawn_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet("enemy-lancer", `${ASSET_ROOT}/Units/Black Units/Lancer/Lancer_Run.png`, {
      frameWidth: 320,
      frameHeight: 320,
    });
    this.load.spritesheet("terrain", `${ASSET_ROOT}/Terrain/Tileset/Tilemap_color1.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet("tree-1", `${ASSET_ROOT}/Terrain/Resources/Wood/Trees/Tree1.png`, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet("tree-2", `${ASSET_ROOT}/Terrain/Resources/Wood/Trees/Tree2.png`, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet("tree-3", `${ASSET_ROOT}/Terrain/Resources/Wood/Trees/Tree3.png`, {
      frameWidth: 256,
      frameHeight: 192,
    });
    this.load.spritesheet("tree-4", `${ASSET_ROOT}/Terrain/Resources/Wood/Trees/Tree4.png`, {
      frameWidth: 256,
      frameHeight: 192,
    });
    this.load.image("arrow", `${ASSET_ROOT}/Units/Blue Units/Archer/Arrow.png`);
    this.load.image("xp", `${ASSET_ROOT}/UI Elements/UI Elements/Icons/Icon_04.png`);
    this.load.image("heart", `${ASSET_ROOT}/UI Elements/UI Elements/Icons/Icon_08.png`);
    for (const upgrade of UPGRADES) {
      this.load.image(upgrade.icon, `${ASSET_ROOT}/UI Elements/UI Elements/Icons/${upgrade.icon}`);
    }
  }

  create() {
    gameState.elapsed = 0;
    gameState.kills = 0;
    gameState.level = 1;
    gameState.xp = 0;
    gameState.nextXp = 18;
    gameState.wave = 1;
    gameState.paused = false;
    gameState.gameOver = false;
    Object.assign(playerStats, {
      maxHp: 100,
      hp: 100,
      speed: 205,
      damage: 50,
      fireRate: 430,
      projectileSpeed: 520,
      projectileLife: 520,
      pierce: 1,
      magnet: 80,
      regen: 0,
    });

    this.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.createAnimations();
    this.createWorld();
    this.createPlayer();
    this.createGroups();
    this.createHud();
    this.createControls();

    this.lastShot = 0;
    this.spawnTimer = 0;
    this.wave = null;
    this.regenTick = 0;
    this.startWave(1);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
  }

  createAnimations() {
    this.anims.create({ key: "hero-idle", frames: this.anims.generateFrameNumbers("hero-idle"), frameRate: 8, repeat: -1 });
    this.anims.create({ key: "hero-run", frames: this.anims.generateFrameNumbers("hero-run"), frameRate: 11, repeat: -1 });
    this.anims.create({ key: "hero-attack", frames: this.anims.generateFrameNumbers("hero-attack"), frameRate: 16, repeat: 0 });
    this.anims.create({ key: "enemy-pawn-run", frames: this.anims.generateFrameNumbers("enemy-pawn"), frameRate: 10, repeat: -1 });
    this.anims.create({ key: "enemy-lancer-run", frames: this.anims.generateFrameNumbers("enemy-lancer"), frameRate: 10, repeat: -1 });
  }

  createWorld() {
    this.groundLayer = this.add.group();
    const cols = Math.ceil(WORLD_SIZE / TILE_SIZE);
    const rows = Math.ceil(WORLD_SIZE / TILE_SIZE);
    const grassFrame = 1;

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const tile = this.add.image(x * TILE_SIZE, y * TILE_SIZE, "terrain", grassFrame).setOrigin(0);
        tile.setDepth(-100);
        this.groundLayer.add(tile);
      }
    }

    this.treeObstacles = this.physics.add.staticGroup();
    const treeKeys = ["tree-1", "tree-2", "tree-3", "tree-4"];
    for (let i = 0; i < 240; i += 1) {
      const clearCenter = i < 18;
      const x = clearCenter ? Phaser.Math.Between(1300, 3300) : Phaser.Math.Between(160, WORLD_SIZE - 160);
      const y = clearCenter ? Phaser.Math.Between(1300, 3300) : Phaser.Math.Between(160, WORLD_SIZE - 160);
      if (Phaser.Math.Distance.Between(x, y, WORLD_SIZE / 2, WORLD_SIZE / 2) < 260) continue;
      if (Phaser.Math.Between(0, 100) < 34 && Phaser.Math.Distance.Between(x, y, WORLD_SIZE / 2, WORLD_SIZE / 2) < 520) continue;
      const key = treeKeys[Phaser.Math.Between(0, treeKeys.length - 1)];
      const tree = this.treeObstacles.create(x, y, key, Phaser.Math.Between(0, 5));
      tree.setOrigin(0.5, 0.9);
      tree.setScale(0.58 + Math.random() * 0.16);
      tree.setDepth(y - 26);
      tree.body.setSize(38, 28).setOffset(109, key === "tree-1" || key === "tree-2" ? 210 : 150);
      tree.refreshBody();
    }
    this.buildPathGrid();
  }

  buildPathGrid() {
    this.pathCellSize = 96;
    this.pathCols = Math.ceil(WORLD_SIZE / this.pathCellSize);
    this.pathRows = Math.ceil(WORLD_SIZE / this.pathCellSize);
    this.pathBlocked = new Uint8Array(this.pathCols * this.pathRows);
    this.treeObstacles.children.each((tree) => {
      const cell = this.worldToPathCell(tree.x, tree.y - 18);
      this.markPathBlocked(cell.x, cell.y);
    });
    const center = this.worldToPathCell(WORLD_SIZE / 2, WORLD_SIZE / 2);
    for (let y = center.y - 2; y <= center.y + 2; y += 1) {
      for (let x = center.x - 2; x <= center.x + 2; x += 1) {
        if (x >= 0 && y >= 0 && x < this.pathCols && y < this.pathRows) this.pathBlocked[y * this.pathCols + x] = 0;
      }
    }
  }

  markPathBlocked(x, y) {
    if (x >= 0 && y >= 0 && x < this.pathCols && y < this.pathRows) this.pathBlocked[y * this.pathCols + x] = 1;
  }

  worldToPathCell(x, y) {
    return {
      x: Phaser.Math.Clamp(Math.floor(x / this.pathCellSize), 0, this.pathCols - 1),
      y: Phaser.Math.Clamp(Math.floor(y / this.pathCellSize), 0, this.pathRows - 1),
    };
  }

  pathCellCenter(cell) {
    return {
      x: cell.x * this.pathCellSize + this.pathCellSize / 2,
      y: cell.y * this.pathCellSize + this.pathCellSize / 2,
    };
  }

  isPathCellWalkable(x, y) {
    return x >= 0 && y >= 0 && x < this.pathCols && y < this.pathRows && this.pathBlocked[y * this.pathCols + x] === 0;
  }

  nearestWalkableCell(cell) {
    if (this.isPathCellWalkable(cell.x, cell.y)) return cell;
    for (let radius = 1; radius <= 5; radius += 1) {
      for (let y = cell.y - radius; y <= cell.y + radius; y += 1) {
        for (let x = cell.x - radius; x <= cell.x + radius; x += 1) {
          if (this.isPathCellWalkable(x, y)) return { x, y };
        }
      }
    }
    return cell;
  }

  lineHasBlockedPathCell(fromX, fromY, toX, toY) {
    const from = this.worldToPathCell(fromX, fromY);
    const to = this.worldToPathCell(toX, toY);
    let x = from.x;
    let y = from.y;
    const dx = Math.abs(to.x - from.x);
    const dy = Math.abs(to.y - from.y);
    const sx = from.x < to.x ? 1 : -1;
    const sy = from.y < to.y ? 1 : -1;
    let err = dx - dy;
    while (true) {
      if (!this.isPathCellWalkable(x, y)) return true;
      if (x === to.x && y === to.y) return false;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  findAStarPath(fromX, fromY, toX, toY) {
    const start = this.nearestWalkableCell(this.worldToPathCell(fromX, fromY));
    const goal = this.nearestWalkableCell(this.worldToPathCell(toX, toY));
    const startIndex = start.y * this.pathCols + start.x;
    const goalIndex = goal.y * this.pathCols + goal.x;
    if (startIndex === goalIndex) return [];
    const open = [startIndex];
    const closed = new Set();
    const cameFrom = new Map();
    const gScore = new Map([[startIndex, 0]]);
    const fScore = new Map([[startIndex, Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y)]]);
    const neighbors = [[-1,0,1],[1,0,1],[0,-1,1],[0,1,1],[-1,-1,1.4],[1,-1,1.4],[-1,1,1.4],[1,1,1.4]];
    for (let iterations = 0; open.length > 0 && iterations < 320; iterations += 1) {
      let best = 0;
      for (let i = 1; i < open.length; i += 1) {
        if ((fScore.get(open[i]) ?? Infinity) < (fScore.get(open[best]) ?? Infinity)) best = i;
      }
      const currentIndex = open.splice(best, 1)[0];
      if (currentIndex === goalIndex) {
        const path = [];
        let cursor = currentIndex;
        while (cameFrom.has(cursor)) {
          const x = cursor % this.pathCols;
          const y = Math.floor(cursor / this.pathCols);
          path.unshift(this.pathCellCenter({ x, y }));
          cursor = cameFrom.get(cursor);
        }
        return path.slice(0, 9);
      }
      closed.add(currentIndex);
      const cx = currentIndex % this.pathCols;
      const cy = Math.floor(currentIndex / this.pathCols);
      for (const [ox, oy, cost] of neighbors) {
        const nx = cx + ox;
        const ny = cy + oy;
        if (!this.isPathCellWalkable(nx, ny)) continue;
        if (ox !== 0 && oy !== 0 && (!this.isPathCellWalkable(cx + ox, cy) || !this.isPathCellWalkable(cx, cy + oy))) continue;
        const nextIndex = ny * this.pathCols + nx;
        if (closed.has(nextIndex)) continue;
        const tentativeG = (gScore.get(currentIndex) ?? Infinity) + cost;
        if (tentativeG >= (gScore.get(nextIndex) ?? Infinity)) continue;
        cameFrom.set(nextIndex, currentIndex);
        gScore.set(nextIndex, tentativeG);
        fScore.set(nextIndex, tentativeG + Math.abs(goal.x - nx) + Math.abs(goal.y - ny));
        if (!open.includes(nextIndex)) open.push(nextIndex);
      }
    }
    return null;
  }

  resetEnemyPath(enemy) {
    enemy.path = [];
    enemy.pathTargetKey = "";
    enemy.nextPathAt = 0;
    enemy.lastPathCheck = 0;
    enemy.lastPathX = enemy.x;
    enemy.lastPathY = enemy.y;
  }

  createPlayer() {
    this.player = this.physics.add.sprite(WORLD_SIZE / 2, WORLD_SIZE / 2, "hero-idle", 0);
    this.player.setScale(0.5);
    this.player.setSize(44, 52).setOffset(74, 100);
    this.player.setCollideWorldBounds(true);
    this.player.play("hero-idle");
    this.player.invulnerableUntil = 0;
    this.physics.add.collider(this.player, this.treeObstacles);
  }

  createGroups() {
    this.enemies = this.physics.add.group({ maxSize: 180 });
    this.projectiles = this.physics.add.group({ maxSize: 70 });
    this.xpOrbs = this.physics.add.group({ maxSize: 260 });
    this.pickups = this.physics.add.group({ maxSize: 12 });

    this.physics.add.collider(this.enemies, this.treeObstacles);
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.overlap(this.projectiles, this.enemies, this.hitEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.enemies, this.damagePlayer, undefined, this);
    this.physics.add.overlap(this.player, this.xpOrbs, this.collectXp, undefined, this);
    this.physics.add.overlap(this.player, this.pickups, this.collectPickup, undefined, this);
  }

  createHud() {
    this.hud = this.add.container(0, 0).setScrollFactor(0).setDepth(10000);
    this.hudBg = this.add.rectangle(0, 0, 390, 96, 0x101610, 0.78).setOrigin(0);
    this.hpBack = this.add.rectangle(0, 0, 250, 16, 0x2b1413).setOrigin(0);
    this.hpFill = this.add.rectangle(0, 0, 250, 16, 0xc23f38).setOrigin(0);
    this.xpBack = this.add.rectangle(0, 0, 250, 12, 0x132038).setOrigin(0);
    this.xpFill = this.add.rectangle(0, 0, 0, 12, 0x4fa8f5).setOrigin(0);
    this.statsText = this.add.text(0, 0, "", {
      fontFamily: "system-ui, sans-serif",
      fontSize: "15px",
      color: "#f4f0df",
    });
    this.pauseButton = this.add.text(0, 0, "Pausar", {
      fontFamily: "system-ui, sans-serif",
      fontSize: "15px",
      color: "#f4f0df",
      backgroundColor: "#253527",
      padding: { x: 11, y: 7 },
    }).setInteractive({ useHandCursor: true });
    this.pauseButton.on("pointerup", () => this.togglePause());
    this.hud.add([this.hudBg, this.hpBack, this.hpFill, this.xpBack, this.xpFill, this.statsText, this.pauseButton]);

    this.pausePanel = this.add.container(0, 0).setScrollFactor(0).setDepth(11000).setVisible(false);
    this.pauseShade = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x070907, 0.62).setOrigin(0);
    this.pauseTitle = this.add.text(0, 0, "PAUSADO", {
      fontFamily: "Georgia, serif",
      fontSize: "42px",
      color: "#f4f0df",
    }).setOrigin(0.5);
    this.pauseHint = this.add.text(0, 0, "WASD move | mouse mira | clique ataca | P/Esc pausa", {
      fontFamily: "system-ui, sans-serif",
      fontSize: "18px",
      color: "#d8d0b8",
      align: "center",
      wordWrap: { width: 620 },
    }).setOrigin(0.5);
    this.resumeButton = this.add.text(0, 0, "Continuar", {
      fontFamily: "system-ui, sans-serif",
      fontSize: "19px",
      color: "#11160f",
      backgroundColor: "#e0c76b",
      padding: { x: 20, y: 10 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.resumeButton.on("pointerup", () => this.togglePause(false));
    this.pausePanel.add([this.pauseShade, this.pauseTitle, this.pauseHint, this.resumeButton]);

    this.levelPanel = this.add.container(0, 0).setScrollFactor(0).setDepth(12000).setVisible(false);
    this.gameOverPanel = this.add.container(0, 0).setScrollFactor(0).setDepth(13000).setVisible(false);
    this.menuHits = [
      {
        group: "hud",
        rect: () => this.boundsRect(this.pauseButton),
        enabled: () => !gameState.gameOver && !this.levelPanel.visible,
        action: () => this.togglePause(),
      },
      {
        group: "pause",
        rect: () => this.boundsRect(this.resumeButton, 10),
        enabled: () => this.pausePanel.visible,
        action: () => this.togglePause(false),
      },
    ];
    this.layoutHud();
    this.layoutPausePanel();
    this.scale.on("resize", this.resizeOverlay, this);
  }

  boundsRect(target, pad = 0) {
    const bounds = target.getBounds();
    return { x: bounds.x - pad, y: bounds.y - pad, w: bounds.width + pad * 2, h: bounds.height + pad * 2 };
  }

  layoutHud() {
    const width = this.scale.width;
    const margin = Math.max(8, Math.min(18, width * 0.025));
    const hudWidth = Math.min(620, Math.max(300, width - margin * 2));
    const hudHeight = width < 520 ? 112 : 96;
    const x = (width - hudWidth) / 2;
    const barX = x + 18;
    const barWidth = Math.max(150, hudWidth - 132);
    this.hpBarWidth = barWidth;
    this.hudBg.setPosition(x, margin).setSize(hudWidth, hudHeight);
    this.hpBack.setPosition(barX, margin + 18).setSize(barWidth, 16);
    this.hpFill.setPosition(barX, margin + 18).setSize(this.hpFill.width, 16);
    this.xpBack.setPosition(barX, margin + 43).setSize(barWidth, 12);
    this.xpFill.setPosition(barX, margin + 43).setSize(this.xpFill.width, 12);
    this.pauseButton.setPosition(x + hudWidth - this.pauseButton.width - 18, margin + 16);
    this.statsText.setPosition(barX, margin + 64);
    this.statsText.setFontSize(width < 520 ? 13 : 15);
    this.statsText.setWordWrapWidth(hudWidth - 36);
  }

  layoutPausePanel() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.pauseShade.setSize(width, height);
    this.pauseTitle.setPosition(width / 2, height / 2 - Math.min(58, height * 0.12));
    this.pauseTitle.setFontSize(width < 520 ? 34 : 42);
    this.pauseHint.setPosition(width / 2, height / 2 + 4);
    this.pauseHint.setFontSize(width < 520 ? 15 : 18);
    this.pauseHint.setWordWrapWidth(Math.max(260, Math.min(620, width - 36)));
    this.resumeButton.setPosition(width / 2, height / 2 + Math.min(64, height * 0.14));
  }

  createControls() {
    this.keys = this.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,P,ESC");
    this.keys.P.on("down", () => this.togglePause());
    this.keys.ESC.on("down", () => this.togglePause());
    this.input.on("pointerdown", (pointer) => {
      if (this.handleMenuPointer(pointer)) return;
      if (!gameState.paused && !gameState.gameOver) this.shoot(true);
    });
  }

  handleMenuPointer(pointer) {
    if (!this.menuHits) return false;
    const screenX = pointer.x;
    const screenY = pointer.y;
    for (let i = this.menuHits.length - 1; i >= 0; i -= 1) {
      const hit = this.menuHits[i];
      if (hit.enabled && !hit.enabled()) continue;
      const rect = typeof hit.rect === "function" ? hit.rect() : hit;
      const insideX = screenX >= rect.x && screenX <= rect.x + rect.w;
      const insideY = screenY >= rect.y && screenY <= rect.y + rect.h;
      if (insideX && insideY) {
        hit.action();
        return true;
      }
    }
    return false;
  }

  clearMenuHits(group) {
    if (!this.menuHits) this.menuHits = [];
    this.menuHits = this.menuHits.filter((hit) => hit.group !== group);
  }

  chooseUpgrade(upgrade) {
    if (!this.levelPanel.visible) return;
    upgrade.apply();
    this.levelPanel.setVisible(false);
    this.clearMenuHits("level");
    gameState.paused = false;
    this.physics.resume();
  }

  update(time, deltaMs) {
    if (gameState.paused || gameState.gameOver || this.levelPanel.visible) return;
    const delta = deltaMs / 1000;
    gameState.elapsed += delta;
    this.movePlayer();
    this.aimPlayer();
    this.spawnEnemies(delta);
    this.updateEnemies(delta);
    this.updateProjectiles(time);
    this.updateOrbs();
    this.updatePickups(delta);
    this.passiveRegen(delta);
    this.shoot(false);
    this.updateHud();
  }

  movePlayer() {
    const x = Number(this.keys.D.isDown) - Number(this.keys.A.isDown);
    const y = Number(this.keys.S.isDown) - Number(this.keys.W.isDown);
    const velocity = new Phaser.Math.Vector2(x, y);
    if (velocity.lengthSq() > 0) velocity.normalize().scale(playerStats.speed);
    this.player.setVelocity(velocity.x, velocity.y);
    if (velocity.x !== 0) this.player.setFlipX(velocity.x < 0);
    if (velocity.lengthSq() > 0) {
      if (this.player.anims.currentAnim?.key !== "hero-run") this.player.play("hero-run");
    } else if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== "hero-idle") {
      this.player.play("hero-idle");
    }
    this.player.setDepth(this.player.y);
  }

  aimPlayer() {
    const worldPointer = this.input.activePointer.positionToCamera(this.cameras.main);
    this.aimAngle = Phaser.Math.Angle.Between(this.player.x, this.player.y, worldPointer.x, worldPointer.y);
    if (Math.abs(Math.cos(this.aimAngle)) > 0.2) this.player.setFlipX(Math.cos(this.aimAngle) < 0);
  }

  shoot(force) {
    const now = this.time.now;
    if (!force && now - this.lastShot < playerStats.fireRate) return;
    if (force && now - this.lastShot < 95) return;
    this.lastShot = now;

    const projectile = this.projectiles.get(this.player.x, this.player.y, "arrow");
    if (!projectile) return;
    projectile.setActive(true).setVisible(true);
    projectile.setScale(0.82);
    projectile.setDepth(this.player.y + 8);
    projectile.setRotation(this.aimAngle);
    projectile.body.enable = true;
    projectile.body.setSize(28, 12);
    projectile.damage = playerStats.damage;
    projectile.pierceLeft = playerStats.pierce;
    projectile.dieAt = now + playerStats.projectileLife;
    this.physics.velocityFromRotation(this.aimAngle, playerStats.projectileSpeed, projectile.body.velocity);
    this.player.play("hero-attack", true);
  }

  startWave(number) {
    const normalCount = 10 + number * 4;
    const eliteCount = number >= 3 ? Math.floor(number / 2) + 1 : 0;
    const totalHorde = normalCount + eliteCount;
    const hordeXpTarget = Math.ceil(gameState.nextXp * 2.15 + number * 6);
    this.wave = {
      id: number,
      normalLeft: normalCount,
      eliteLeft: eliteCount,
      totalHorde,
      spawned: 0,
      killed: 0,
      bossSpawned: false,
      bossAlive: false,
      completeDelay: 0,
      spawnDelay: Math.max(0.22, 0.58 - number * 0.025),
      xpLeft: hordeXpTarget,
      xpEnemiesLeft: totalHorde,
    };
    gameState.wave = number;
    this.spawnTimer = 0.6;
  }

  spawnEnemies(delta) {
    if (!this.wave) this.startWave(gameState.wave || 1);

    if (this.wave.completeDelay > 0) {
      this.wave.completeDelay -= delta;
      if (this.wave.completeDelay <= 0) this.startWave(this.wave.id + 1);
      return;
    }

    if (this.wave.spawned < this.wave.totalHorde) {
      this.spawnTimer -= delta;
      while (this.spawnTimer <= 0 && this.wave.spawned < this.wave.totalHorde) {
        this.spawnWaveEnemy();
        this.spawnTimer += this.wave.spawnDelay;
      }
      return;
    }

    if (!this.wave.bossSpawned && this.wave.killed >= this.wave.totalHorde) {
      this.spawnBoss();
    }
  }

  spawnWaveEnemy() {
    const point = this.getSpawnPoint();
    const difficulty = 1 + this.wave.id * 0.18 + gameState.elapsed / 120;
    const elite = this.wave.eliteLeft > 0 && (this.wave.normalLeft <= 0 || Math.random() < 0.22 + this.wave.id * 0.015);
    if (elite) this.wave.eliteLeft -= 1;
    else this.wave.normalLeft -= 1;

    const enemy = this.enemies.get(point.x, point.y, elite ? "enemy-lancer" : "enemy-pawn");
    if (!enemy) return;
    enemy.setActive(true).setVisible(true);
    enemy.body.enable = true;
    enemy.waveId = this.wave.id;
    enemy.isBoss = false;
    enemy.kind = elite ? "lancer" : "pawn";
    enemy.maxHp = elite ? 95 + difficulty * 18 : 42 + difficulty * 9;
    enemy.hp = enemy.maxHp;
    enemy.damage = elite ? 18 + Math.floor(this.wave.id / 3) : 10 + Math.floor(this.wave.id / 4);
    enemy.speed = elite ? 92 + difficulty * 5 : 112 + difficulty * 6;
    const fairShare = Math.ceil(this.wave.xpLeft / Math.max(1, this.wave.xpEnemiesLeft));
    const baseXp = elite ? Math.ceil(enemy.maxHp / 8) + 5 : Math.ceil(enemy.maxHp / 9);
    enemy.xp = Math.max(baseXp, fairShare);
    this.wave.xpLeft -= enemy.xp;
    this.wave.xpEnemiesLeft -= 1;
    enemy.hitCooldown = 0;
    this.resetEnemyPath(enemy);
    enemy.clearTint();
    enemy.setScale(elite ? 0.34 : 0.47);
    enemy.setSize(elite ? 58 : 44, elite ? 58 : 48).setOffset(elite ? 132 : 74, elite ? 170 : 102);
    enemy.play(elite ? "enemy-lancer-run" : "enemy-pawn-run");
    this.wave.spawned += 1;
  }

  spawnBoss() {
    const point = this.getSpawnPoint();
    const enemy = this.enemies.get(point.x, point.y, "enemy-lancer");
    if (!enemy) return;
    const difficulty = 1 + this.wave.id * 0.28;
    enemy.setActive(true).setVisible(true);
    enemy.body.enable = true;
    enemy.waveId = this.wave.id;
    enemy.isBoss = true;
    enemy.kind = "boss";
    enemy.maxHp = 420 + this.wave.id * 150 + gameState.level * 55;
    enemy.hp = enemy.maxHp;
    enemy.damage = 24 + Math.floor(this.wave.id * 1.5);
    enemy.speed = 76 + difficulty * 5;
    enemy.xp = Math.ceil(gameState.nextXp * 1.1) + this.wave.id * 8;
    enemy.hitCooldown = 0;
    this.resetEnemyPath(enemy);
    enemy.setScale(0.58 + Math.min(0.22, this.wave.id * 0.015));
    enemy.setSize(86, 84).setOffset(118, 164);
    enemy.setTint(0xd9a441);
    enemy.play("enemy-lancer-run");
    this.wave.bossSpawned = true;
    this.wave.bossAlive = true;
  }

  getSpawnPoint() {
    const camera = this.cameras.main;
    const margin = 140;
    const side = Phaser.Math.Between(0, 3);
    const minX = Phaser.Math.Clamp(camera.scrollX - margin, 60, WORLD_SIZE - 60);
    const maxX = Phaser.Math.Clamp(camera.scrollX + camera.width + margin, 60, WORLD_SIZE - 60);
    const minY = Phaser.Math.Clamp(camera.scrollY - margin, 60, WORLD_SIZE - 60);
    const maxY = Phaser.Math.Clamp(camera.scrollY + camera.height + margin, 60, WORLD_SIZE - 60);
    let point;
    if (side === 0) point = { x: Phaser.Math.Between(minX, maxX), y: Phaser.Math.Clamp(minY, 60, WORLD_SIZE - 60) };
    else if (side === 1) point = { x: Phaser.Math.Between(minX, maxX), y: Phaser.Math.Clamp(maxY, 60, WORLD_SIZE - 60) };
    else if (side === 2) point = { x: Phaser.Math.Clamp(minX, 60, WORLD_SIZE - 60), y: Phaser.Math.Between(minY, maxY) };
    else point = { x: Phaser.Math.Clamp(maxX, 60, WORLD_SIZE - 60), y: Phaser.Math.Between(minY, maxY) };
    const cell = this.nearestWalkableCell(this.worldToPathCell(point.x, point.y));
    return this.pathCellCenter(cell);
  }

  updateEnemies(delta) {
    this.enemies.children.each((enemy) => {
      if (!enemy.active) return;
      const target = this.getEnemyMoveTarget(enemy);
      const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, target.x, target.y);
      this.physics.velocityFromRotation(angle, enemy.speed, enemy.body.velocity);
      enemy.setFlipX(enemy.body.velocity.x < 0);
      enemy.setDepth(enemy.y);
      enemy.hitCooldown = Math.max(0, enemy.hitCooldown - delta);
      this.detectEnemyStuck(enemy);
    });
  }

  getEnemyMoveTarget(enemy) {
    const distance = Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y);
    if (distance < 170 || !this.lineHasBlockedPathCell(enemy.x, enemy.y, this.player.x, this.player.y)) {
      enemy.path = [];
      return this.player;
    }

    const playerCell = this.worldToPathCell(this.player.x, this.player.y);
    const targetKey = `${playerCell.x}:${playerCell.y}`;
    if (this.time.now >= enemy.nextPathAt || enemy.pathTargetKey !== targetKey || !enemy.path?.length) {
      enemy.path = this.findAStarPath(enemy.x, enemy.y, this.player.x, this.player.y) || [];
      enemy.pathTargetKey = targetKey;
      enemy.nextPathAt = this.time.now + 520 + Phaser.Math.Between(0, 180);
    }

    while (enemy.path.length > 0 && Phaser.Math.Distance.Between(enemy.x, enemy.y, enemy.path[0].x, enemy.path[0].y) < 34) {
      enemy.path.shift();
    }
    return enemy.path[0] || this.player;
  }

  detectEnemyStuck(enemy) {
    if (this.time.now < enemy.lastPathCheck + 720) return;
    const moved = Phaser.Math.Distance.Between(enemy.x, enemy.y, enemy.lastPathX, enemy.lastPathY);
    if (moved < 6 && Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) > 130) {
      enemy.path = [];
      enemy.nextPathAt = 0;
    }
    enemy.lastPathCheck = this.time.now;
    enemy.lastPathX = enemy.x;
    enemy.lastPathY = enemy.y;
  }

  updateProjectiles(time) {
    this.projectiles.children.each((projectile) => {
      if (!projectile.active) return;
      if (time > projectile.dieAt) this.killProjectile(projectile);
    });
  }

  hitEnemy(projectile, enemy) {
    if (!projectile.active || !enemy.active) return;
    enemy.hp -= projectile.damage;
    enemy.setTintFill(0xffffff);
    this.time.delayedCall(55, () => {
      if (enemy.active) {
        enemy.clearTint();
        if (enemy.isBoss) enemy.setTint(0xd9a441);
      }
    });
    projectile.pierceLeft -= 1;
    if (projectile.pierceLeft <= 0) this.killProjectile(projectile);
    if (enemy.hp <= 0) this.killEnemy(enemy);
  }

  killProjectile(projectile) {
    projectile.body.stop();
    projectile.body.enable = false;
    projectile.setActive(false).setVisible(false);
  }

  killEnemy(enemy) {
    gameState.kills += 1;
    const wasBoss = enemy.isBoss;
    if (this.wave && enemy.waveId === this.wave.id) {
      if (wasBoss) {
        this.wave.bossAlive = false;
        this.wave.completeDelay = 2.2;
      } else {
        this.wave.killed += 1;
      }
    }
    if (Math.random() < (wasBoss ? 1 : enemy.kind === "lancer" ? 0.08 : 0.04)) {
      const heart = this.pickups.get(enemy.x, enemy.y, "heart");
      if (heart) {
        heart.setActive(true).setVisible(true);
        heart.body.enable = true;
        heart.type = "heart";
        heart.value = 18;
        heart.setScale(0.7);
      }
    }
    const orb = this.xpOrbs.get(enemy.x, enemy.y, "xp");
    if (orb) {
      orb.setActive(true).setVisible(true);
      orb.body.enable = true;
      orb.value = enemy.xp;
      orb.setScale(wasBoss ? 1.05 : enemy.kind === "lancer" ? 0.72 : 0.55);
    }
    if (wasBoss) {
      for (let i = 0; i < 3; i += 1) {
        const bossHeart = this.pickups.get(enemy.x + Phaser.Math.Between(-36, 36), enemy.y + Phaser.Math.Between(-28, 28), "heart");
        if (!bossHeart) continue;
        bossHeart.setActive(true).setVisible(true);
        bossHeart.body.enable = true;
        bossHeart.type = "heart";
        bossHeart.value = 24;
        bossHeart.setScale(0.82);
      }
    }
    enemy.body.stop();
    enemy.body.enable = false;
    enemy.setActive(false).setVisible(false);
  }

  damagePlayer(player, enemy) {
    if (!enemy.active || enemy.hitCooldown > 0 || this.time.now < player.invulnerableUntil) return;
    playerStats.hp -= enemy.damage;
    enemy.hitCooldown = 0.65;
    player.invulnerableUntil = this.time.now + 260;
    this.cameras.main.shake(80, 0.003);
    player.setTintFill(0xffece6);
    this.time.delayedCall(80, () => player.clearTint());
    if (playerStats.hp <= 0) this.endGame();
  }

  updateOrbs() {
    this.xpOrbs.children.each((orb) => {
      if (!orb.active) return;
      const distance = Phaser.Math.Distance.Between(orb.x, orb.y, this.player.x, this.player.y);
      if (distance < playerStats.magnet) {
        const angle = Phaser.Math.Angle.Between(orb.x, orb.y, this.player.x, this.player.y);
        this.physics.velocityFromRotation(angle, 220 + (playerStats.magnet - distance) * 2, orb.body.velocity);
      } else {
        orb.body.setVelocity(0, 0);
      }
      orb.setDepth(orb.y - 6);
    });
  }

  updatePickups(delta) {
    this.pickups.children.each((pickup) => {
      if (!pickup.active) return;
      pickup.rotation += delta * 1.6;
      pickup.setDepth(pickup.y - 6);
    });
  }

  collectXp(player, orb) {
    gameState.xp += orb.value;
    orb.body.enable = false;
    orb.setActive(false).setVisible(false);
    while (gameState.xp >= gameState.nextXp) {
      gameState.xp -= gameState.nextXp;
      gameState.level += 1;
      gameState.nextXp = Math.floor(gameState.nextXp * 1.2 + 6);
      this.showLevelUp();
    }
  }

  collectPickup(player, pickup) {
    if (pickup.type === "heart") playerStats.hp = Math.min(playerStats.maxHp, playerStats.hp + pickup.value);
    pickup.body.enable = false;
    pickup.setActive(false).setVisible(false);
  }

  passiveRegen(delta) {
    if (playerStats.regen <= 0) return;
    this.regenTick += delta;
    if (this.regenTick >= 1) {
      this.regenTick = 0;
      playerStats.hp = Math.min(playerStats.maxHp, playerStats.hp + playerStats.regen);
    }
  }

  renderLevelUpPanel(choices) {
    if (!choices) return;
    this.currentLevelChoices = choices;
    this.levelPanel.removeAll(true);
    this.clearMenuHits("level");
    const w = this.scale.width;
    const h = this.scale.height;
    const narrow = w < 780;
    const columns = narrow ? 1 : 3;
    const gap = narrow ? 10 : 18;
    const titleY = Math.max(42, Math.min(82, h * 0.13));
    const cardW = narrow ? Math.min(420, w - 32) : Math.min(260, Math.max(210, (w - 84) / 3));
    const availableH = Math.max(240, h - titleY - 74);
    const cardH = narrow ? Math.max(82, Math.min(140, (availableH - gap * 2) / 3)) : 148;
    const totalW = columns * cardW + (columns - 1) * gap;
    const totalH = narrow ? choices.length * cardH + (choices.length - 1) * gap : cardH;
    const startX = (w - totalW) / 2;
    const minStartY = titleY + (narrow ? 58 : 82);
    const maxStartY = Math.max(minStartY, h - totalH - 16);
    const startY = narrow ? Math.min(Math.max(minStartY, (h - totalH) / 2 + 32), maxStartY) : Math.max(minStartY, h / 2 - cardH / 2);

    const shade = this.add.rectangle(0, 0, w, h, 0x070907, 0.68).setOrigin(0);
    const title = this.add.text(w / 2, titleY, `Nivel ${gameState.level}`, {
      fontFamily: "Georgia, serif",
      fontSize: narrow ? "32px" : "40px",
      color: "#f4f0df",
    }).setOrigin(0.5);
    const subtitle = this.add.text(w / 2, titleY + (narrow ? 34 : 42), "Escolha um poder", {
      fontFamily: "system-ui, sans-serif",
      fontSize: narrow ? "15px" : "17px",
      color: "#d8d0b8",
    }).setOrigin(0.5);
    this.levelPanel.add([shade, title, subtitle]);

    choices.forEach((upgrade, index) => {
      const col = narrow ? 0 : index;
      const row = narrow ? index : 0;
      const x = startX + col * (cardW + gap);
      const y = startY + row * (cardH + gap);
      const bg = this.add.rectangle(x, y, cardW, cardH, 0x243427, 0.96).setOrigin(0).setStrokeStyle(2, 0xd6bd62);
      const icon = this.add.image(x + 34, y + Math.min(38, cardH * 0.33), upgrade.icon).setScale(narrow ? 0.62 : 0.78);
      const name = this.add.text(x + 66, y + 20, upgrade.title, {
        fontFamily: "system-ui, sans-serif",
        fontSize: narrow ? "16px" : "18px",
        color: "#f4f0df",
        wordWrap: { width: cardW - 86 },
      });
      const body = this.add.text(x + 22, y + (narrow ? 66 : 78), upgrade.body, {
        fontFamily: "system-ui, sans-serif",
        fontSize: narrow ? "13px" : "15px",
        color: "#d8d0b8",
        wordWrap: { width: cardW - 44 },
      });
      const hit = this.add.zone(x, y, cardW, cardH).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on("pointerover", () => bg.setFillStyle(0x314834, 1));
      hit.on("pointerout", () => bg.setFillStyle(0x243427, 0.96));
      this.menuHits.push({
        group: "level",
        rect: () => ({ x, y, w: cardW, h: cardH }),
        enabled: () => this.levelPanel.visible,
        action: () => this.chooseUpgrade(upgrade),
      });
      hit.on("pointerup", () => this.chooseUpgrade(upgrade));
      this.levelPanel.add([bg, icon, name, body, hit]);
    });
    this.levelPanel.setVisible(true);
  }

  showLevelUp() {
    gameState.paused = true;
    this.physics.pause();
    this.renderLevelUpPanel(Phaser.Utils.Array.Shuffle(UPGRADES).slice(0, 3));
  }
  togglePause(force) {
    if (gameState.gameOver || this.levelPanel.visible) return;
    gameState.paused = typeof force === "boolean" ? force : !gameState.paused;
    this.pausePanel.setVisible(gameState.paused);
    if (gameState.paused) this.physics.pause();
    else this.physics.resume();
  }

  renderGameOverPanel() {
    this.gameOverPanel.removeAll(true);
    this.clearMenuHits("gameover");
    const w = this.scale.width;
    const h = this.scale.height;
    const narrow = w < 560;
    const shade = this.add.rectangle(0, 0, w, h, 0x090807, 0.76).setOrigin(0);
    const title = this.add.text(w / 2, h / 2 - Math.min(76, h * 0.18), "Fim da run", {
      fontFamily: "Georgia, serif",
      fontSize: narrow ? "36px" : "46px",
      color: "#f4f0df",
    }).setOrigin(0.5);
    const stats = this.add.text(w / 2, h / 2 - 12, `Tempo ${this.formatTime(gameState.elapsed)}  |  Abates ${gameState.kills}  |  Nivel ${gameState.level}`, {
      fontFamily: "system-ui, sans-serif",
      fontSize: narrow ? "15px" : "18px",
      color: "#d8d0b8",
      align: "center",
      wordWrap: { width: Math.max(260, w - 40) },
    }).setOrigin(0.5);
    const restart = this.add.text(w / 2, h / 2 + Math.min(58, h * 0.15), "Reiniciar", {
      fontFamily: "system-ui, sans-serif",
      fontSize: narrow ? "18px" : "20px",
      color: "#11160f",
      backgroundColor: "#e0c76b",
      padding: { x: 22, y: 10 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    restart.on("pointerup", () => this.scene.restart());
    this.menuHits.push({
      group: "gameover",
      rect: () => this.boundsRect(restart, 10),
      enabled: () => this.gameOverPanel.visible,
      action: () => this.scene.restart(),
    });
    this.gameOverPanel.add([shade, title, stats, restart]);
    this.gameOverPanel.setVisible(true);
  }

  endGame() {
    gameState.gameOver = true;
    this.physics.pause();
    this.renderGameOverPanel();
  }
  updateHud() {
    this.hpFill.width = (this.hpBarWidth || 250) * Phaser.Math.Clamp(playerStats.hp / playerStats.maxHp, 0, 1);
    this.xpFill.width = (this.hpBarWidth || 250) * Phaser.Math.Clamp(gameState.xp / gameState.nextXp, 0, 1);
    const waveText = this.wave ? (this.wave.bossAlive ? "Boss" : `${this.wave.killed}/${this.wave.totalHorde}`) : "-";
    const hpText = `HP ${Math.ceil(Math.max(0, playerStats.hp))}/${playerStats.maxHp}`;
    const xpText = `XP ${gameState.xp}/${gameState.nextXp}`;
    const tailText = `Onda ${gameState.wave} ${waveText}   ${this.formatTime(gameState.elapsed)}   KOs ${gameState.kills}`;
    const text = this.scale.width < 520
      ? `${hpText}   ${xpText}   Niv ${gameState.level}` + "\n" + tailText
      : `${hpText}   ${xpText}   Niv ${gameState.level}   ${tailText}`;
    this.statsText.setText(text);
  }

  resizeOverlay(gameSize) {
    const width = gameSize?.width || this.scale.width;
    const height = gameSize?.height || this.scale.height;
    this.layoutHud();
    this.layoutPausePanel();
    if (this.levelPanel?.visible && this.currentLevelChoices) this.renderLevelUpPanel(this.currentLevelChoices);
    if (this.gameOverPanel?.visible) this.renderGameOverPanel();
    if (this.player) this.updateHud();
  }
  formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = Math.floor(seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }
}

if (!window.Phaser) {
  document.body.innerHTML = '<div style="display:grid;place-items:center;height:100%;padding:24px;text-align:center">Phaser nao carregou. Conecte a internet para baixar a biblioteca via CDN.</div>';
} else {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: "#192418",
    pixelArt: true,
    roundPixels: true,
    physics: {
      default: "arcade",
      arcade: {
        gravity: { y: 0 },
        debug: false,
      },
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: RoguelikeScene,
  });
}
