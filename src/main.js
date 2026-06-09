const canvas = document.querySelector("#battleCanvas");
const context = canvas.getContext("2d");

const elements = {
  deckCount: document.querySelector("#deckCount"),
  discardCount: document.querySelector("#discardCount"),
  handCount: document.querySelector("#handCount"),
  costText: document.querySelector("#costText"),
  costFill: document.querySelector("#costFill"),
  handCards: document.querySelector("#handCards"),
  pauseButton: document.querySelector("#pauseButton"),
  restartButton: document.querySelector("#restartButton")
};

const roleColor = {
  tank: "#57c7e8",
  fighter: "#ff695f",
  priest: "#f5c54b",
  enemy: "#d8ded5",
  warning: "#f5c54b",
  danger: "#ff516a",
  good: "#38d390"
};

const roleName = {
  tank: "坦克",
  fighter: "斗士",
  priest: "牧师"
};

const costMax = 4;
const costRegen = 0.45;
const worldBounds = { minX: 18, maxX: 84, minY: 22, maxY: 76 };
const twoPi = Math.PI * 2;

let state;
let heroes;
let enemies;
let effects;
let view = { width: 1400, height: 780, deviceRatio: 1, scale: 1, originX: 700, originY: 58 };
let lastFrameTime = 0;
let intervalLoopActive = false;
let handRenderKey = "";

function resetGame() {
  heroes = createHeroes();
  enemies = createEnemies();
  effects = { beams: [], particles: [], floaters: [], rings: [] };
  state = {
    time: 0,
    paused: false,
    result: null,
    cost: costMax,
    deck: buildDeck(),
    hand: [],
    discard: [],
    drawTimer: 0.65,
    drawInterval: 2.3,
    handLimit: 7,
    event: null,
    eventLock: 0,
    actionFocus: null,
    teamGuard: 0,
    teamHaste: 1,
    casterCast: null,
    screenShake: 0
  };
  handRenderKey = "";
  shuffle(state.deck);
  renderHud(true);
}

function createHeroes() {
  return {
    tank: createUnit({ id: "tank", team: "hero", role: "tank", name: "岚盾", mark: "T", worldX: 42, worldY: 54, radius: 1.7, height: 5.8, color: roleColor.tank, maxHp: 330, speed: 12, attackRange: 6.2, attack: 16, autoInterval: 1.18, skillInterval: 5.2 }),
    fighter: createUnit({ id: "fighter", team: "hero", role: "fighter", name: "白刃", mark: "D", worldX: 46, worldY: 66, radius: 1.35, height: 5.1, color: roleColor.fighter, maxHp: 215, speed: 17, attackRange: 5.6, attack: 26, autoInterval: 0.78, skillInterval: 4.0 }),
    priest: createUnit({ id: "priest", team: "hero", role: "priest", name: "萤灯", mark: "P", worldX: 32, worldY: 64, radius: 1.32, height: 5.0, color: roleColor.priest, maxHp: 190, speed: 10.5, attackRange: 18, attack: 10, autoInterval: 1.45, skillInterval: 4.8 })
  };
}

function createEnemies() {
  return [
    createUnit({ id: "boss", team: "enemy", role: "boss", name: "裂刃队长", mark: "B", worldX: 61, worldY: 50, radius: 2.45, height: 7.4, color: "#d8ded5", maxHp: 620, speed: 6, attackRange: 7.4, attack: 24, autoInterval: 1.55, skillInterval: 5.1 }),
    createUnit({ id: "spearman", team: "enemy", role: "skirmisher", name: "突袭枪兵", mark: "L", worldX: 68, worldY: 66, radius: 1.42, height: 5.0, color: "#f5c54b", maxHp: 260, speed: 14, attackRange: 5.8, attack: 20, autoInterval: 1.16, skillInterval: 5.8 }),
    createUnit({ id: "caster", team: "enemy", role: "caster", name: "苦修者", mark: "Z", worldX: 76, worldY: 38, radius: 1.48, height: 5.3, color: "#b99cff", maxHp: 230, speed: 7, attackRange: 22, attack: 14, autoInterval: 1.75, skillInterval: 6.6 })
  ];
}

function createUnit(config) {
  return {
    ...config,
    hp: config.maxHp,
    shield: config.team === "hero" && config.id === "tank" ? 24 : 0,
    targetX: config.worldX,
    targetY: config.worldY,
    facingX: config.team === "hero" ? 1 : -1,
    facingY: 0,
    autoTimer: 0.25 + Math.random() * 0.8,
    skillTimer: config.skillInterval * (0.45 + Math.random() * 0.35),
    hitFlash: 0,
    castFlash: 0,
    dashTime: 0,
    executeOffered: false,
    taunted: 0,
    vulnerable: 0,
    stun: 0
  };
}

function buildDeck() {
  const cards = [
    createCard("steel-wall", "tank", "ultimate", "钢壁宣言", 3.0, [], playSteelWall),
    createCard("taunt", "tank", "active", "战吼嘲讽", 1.1, [], playTaunt),
    createCard("shield-rush", "tank", "active", "盾阵推进", 1.0, [], playShieldRush),
    createCard("brace", "tank", "timing", "架盾卸力", 0.8, ["tank-heavy"], playBrace),
    createCard("parry", "tank", "timing", "弹反", 1.2, ["tank-heavy"], playParry),
    createCard("final-dance", "fighter", "ultimate", "终幕连舞", 3.0, [], playFinalDance),
    createCard("dash-slash", "fighter", "active", "突进斩", 1.0, [], playDashSlash),
    createCard("pierce", "fighter", "active", "破甲刺击", 1.1, [], playPierce),
    createCard("dodge", "fighter", "timing", "极限闪避", 0.8, ["duelist-lunge"], playDodge),
    createCard("counter", "fighter", "timing", "侧身反打", 0.9, ["duelist-lunge"], playCounter),
    createCard("execute", "fighter", "timing", "处决", 1.4, ["execute"], playExecute),
    createCard("mass-heal", "priest", "ultimate", "群体圣疗", 2.8, [], playMassHeal),
    createCard("quick-heal", "priest", "active", "快速治疗", 0.8, [], playQuickHeal),
    createCard("barrier", "priest", "active", "光盾祝福", 1.0, [], playBarrier),
    createCard("nova", "priest", "active", "神圣新星", 1.5, [], playHolyNova)
  ];
  return cards.map((cardData, index) => ({ ...cardData, uid: `${cardData.id}-${index}` }));
}

function createCard(id, owner, kind, title, cost, windows, play) {
  return { id, owner, kind, title, cost, windows, play };
}

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  view.width = Math.max(720, bounds.width || 1400);
  view.height = Math.max(420, bounds.height || 780);
  view.deviceRatio = Math.min(window.devicePixelRatio || 1, 2);
  view.scale = Math.min(view.width / 116, view.height / 78);
  view.originX = view.width * 0.5;
  view.originY = view.height * 0.055;
  canvas.width = Math.floor(view.width * view.deviceRatio);
  canvas.height = Math.floor(view.height * view.deviceRatio);
  context.setTransform(view.deviceRatio, 0, 0, view.deviceRatio, 0, 0);
}

function frameLoop(timestamp) {
  if (intervalLoopActive) return;
  runFrame(timestamp);
  requestAnimationFrame(frameLoop);
}

function runFrame(timestamp) {
  const delta = Math.min(0.05, (timestamp - lastFrameTime) / 1000 || 0);
  lastFrameTime = timestamp;
  update(delta);
  draw();
  renderHud(false);
}

function startLoop() {
  let hasAnimationFrame = false;
  requestAnimationFrame(timestamp => {
    hasAnimationFrame = true;
    lastFrameTime = timestamp;
    frameLoop(timestamp);
  });

  setTimeout(() => {
    if (hasAnimationFrame) return;
    intervalLoopActive = true;
    lastFrameTime = performance.now();
    setInterval(() => runFrame(performance.now()), 1000 / 60);
  }, 250);
}

function update(delta) {
  updateEffects(delta);
  if (!state || state.paused || state.result) return;

  const slowFactor = state.event ? 0.28 : state.actionFocus ? 0.22 : 1;
  state.time += delta * slowFactor;
  state.cost = clamp(state.cost + costRegen * delta, 0, costMax);
  state.teamGuard = Math.max(0, state.teamGuard - delta);
  state.eventLock = Math.max(0, state.eventLock - delta);
  state.screenShake = Math.max(0, state.screenShake - delta * 5);
  updateActionFocus(delta);
  const worldDelta = delta * slowFactor;

  updateCards(worldDelta);
  updateBuffs(worldDelta);
  updateHeroSquad(worldDelta);
  updateEnemySquad(worldDelta);
  updateCasterCast(worldDelta);
  updateTimingEvent(delta);
  checkExecuteWindow();
  checkBattleEnd();
}

function updateActionFocus(delta) {
  if (!state.actionFocus) return;
  state.actionFocus.timer -= delta;
  if (state.actionFocus.timer <= 0) {
    state.actionFocus = null;
  }
}

function updateCards(delta) {
  if (state.hand.length >= state.handLimit || state.deck.length === 0) return;
  state.drawTimer -= delta;
  if (state.drawTimer <= 0) {
    const cardIndex = Math.floor(Math.random() * state.deck.length);
    state.hand.push(state.deck.splice(cardIndex, 1)[0]);
    state.drawTimer = state.drawInterval;
  }
}

function updateBuffs(delta) {
  allUnits().forEach(unit => {
    unit.hitFlash = Math.max(0, unit.hitFlash - delta * 4.2);
    unit.castFlash = Math.max(0, unit.castFlash - delta * 2.8);
    unit.dashTime = Math.max(0, unit.dashTime - delta);
    unit.taunted = Math.max(0, unit.taunted - delta);
    unit.vulnerable = Math.max(0, unit.vulnerable - delta);
    unit.stun = Math.max(0, unit.stun - delta);
  });
}

function updateHeroSquad(delta) {
  const boss = livingEnemies().find(enemy => enemy.id === "boss") || closestEnemy(heroes.tank);
  const fighterTarget = lowestEnemy();
  if (boss) {
    setDestination(heroes.tank, boss.worldX - 6.2, boss.worldY + 4.2);
  }
  if (fighterTarget) {
    const orbitAngle = state.time * 1.35;
    setDestination(heroes.fighter, fighterTarget.worldX + Math.cos(orbitAngle) * 5.6, fighterTarget.worldY + Math.sin(orbitAngle) * 6.4);
  }
  if (boss) {
    setDestination(heroes.priest, heroes.tank.worldX - 12, heroes.tank.worldY + 10);
  }

  Object.values(heroes).forEach(hero => {
    if (!isAlive(hero)) return;
    moveUnit(hero, delta);
    hero.autoTimer -= delta * state.teamHaste;
    hero.skillTimer -= delta * state.teamHaste;
    if (hero.autoTimer <= 0) {
      hero.autoTimer = hero.autoInterval;
      heroAuto(hero);
    }
    if (hero.skillTimer <= 0) {
      hero.skillTimer = hero.skillInterval;
      heroSkill(hero);
    }
  });
}

function updateEnemySquad(delta) {
  livingEnemies().forEach(enemy => {
    if (enemy.stun > 0) return;
    enemy.autoTimer -= delta;
    enemy.skillTimer -= delta;
    enemyThink(enemy);
    moveUnit(enemy, delta);
    if (enemy.autoTimer <= 0) {
      enemy.autoTimer = enemy.autoInterval;
      enemyAuto(enemy);
    }
    if (enemy.skillTimer <= 0) {
      enemy.skillTimer = enemy.skillInterval;
      enemySkill(enemy);
    }
  });
}

function enemyThink(enemy) {
  if (enemy.id === "boss") {
    setDestination(enemy, 60 + Math.sin(state.time * 0.45) * 1.5, 50 + Math.cos(state.time * 0.38) * 1.2);
    return;
  }
  if (enemy.id === "spearman") {
    const orbitAngle = state.time * 0.85 + 1.4;
    setDestination(enemy, heroes.fighter.worldX + Math.cos(orbitAngle) * 7, heroes.fighter.worldY + Math.sin(orbitAngle) * 6);
    return;
  }
  if (enemy.id === "caster") {
    setDestination(enemy, 75 + Math.sin(state.time * 0.3) * 2, 38 + Math.cos(state.time * 0.26) * 2);
  }
}

function updateCasterCast(delta) {
  if (!state.casterCast) return;
  const cast = state.casterCast;
  cast.timer -= delta;
  if (cast.timer > 0) return;
  Object.values(heroes).forEach(hero => {
    if (isAlive(hero) && worldDistance(hero, cast) < cast.radius) {
      damageHero(hero, 24, null, "#b99cff");
    }
  });
  addRing(cast.worldX, cast.worldY, cast.radius, "#b99cff");
  state.casterCast = null;
}

function heroAuto(hero) {
  const target = hero.id === "priest" ? lowestEnemy() : closestEnemy(hero);
  if (!target || worldDistance(hero, target) > hero.attackRange + target.radius) return;
  const damage = hero.attack * (hero.id === "fighter" && hero.crit ? 2.1 : 1);
  hero.crit = false;
  damageEnemy(target, damage, hero, hero.color);
  addBeam(hero, target, hero.color, 0.16);
}

function heroSkill(hero) {
  if (hero.id === "tank") {
    const target = closestEnemy(hero);
    if (!target) return;
    hero.castFlash = 1;
    hero.shield += 22;
    target.taunted = 3.2;
    damageEnemy(target, 28, hero, roleColor.tank);
    addRing(hero.worldX, hero.worldY, 4.8, roleColor.tank);
  }
  if (hero.id === "fighter") {
    const target = lowestEnemy();
    if (!target) return;
    hero.castFlash = 1;
    quickStep(hero, target, 0.45);
    damageEnemy(target, 42, hero, roleColor.fighter);
    addBeam(hero, target, roleColor.fighter, 0.24);
  }
  if (hero.id === "priest") {
    const ally = lowestHero();
    if (!ally) return;
    hero.castFlash = 1;
    healHero(ally, 36);
    addBeam(hero, ally, roleColor.priest, 0.22);
  }
}

function enemyAuto(enemy) {
  const target = chooseHeroTarget(enemy);
  if (!target || worldDistance(enemy, target) > enemy.attackRange + target.radius) return;
  damageHero(target, enemy.attack * (state.teamGuard > 0 ? 0.72 : 1), enemy, enemy.color);
  addBeam(enemy, target, enemy.color, 0.16);
}

function enemySkill(enemy) {
  if (state.event || state.eventLock > 0 || state.result) return;
  if (enemy.id === "boss" && isAlive(heroes.tank)) {
    openTimingWindow({ type: "tank-heavy", source: enemy, target: heroes.tank, duration: 1.75, damage: 76 });
  }
  if (enemy.id === "spearman" && isAlive(heroes.fighter)) {
    openTimingWindow({ type: "duelist-lunge", source: enemy, target: heroes.fighter, duration: 1.45, damage: 58 });
  }
  if (enemy.id === "caster") {
    state.casterCast = { worldX: heroes.priest.worldX + 1, worldY: heroes.priest.worldY - 1, radius: 8.5, timer: 1.35 };
    enemy.castFlash = 1;
  }
}

function openTimingWindow(config) {
  if (state.event || state.eventLock > 0 || state.result) return false;
  if (!isAlive(config.source) || !isAlive(config.target)) return false;
  state.event = { ...config, timer: config.duration };
  state.eventLock = 0.35;
  config.source.castFlash = 1;
  addRing(config.target.worldX, config.target.worldY, config.type === "tank-heavy" ? 7.8 : 6.2, roleColor.warning);
  return true;
}

function updateTimingEvent(delta) {
  if (!state.event) return;
  state.event.timer -= delta;
  if (state.event.timer > 0) return;
  resolveTimingDefault();
}

function resolveTimingDefault() {
  const event = state.event;
  if (!event) return;
  if (event.type === "tank-heavy") {
    damageHero(event.target, event.damage, event.source, roleColor.danger);
    state.screenShake = 1;
  }
  if (event.type === "duelist-lunge") {
    quickStep(event.source, event.target, 0.18);
    damageHero(event.target, event.damage, event.source, roleColor.danger);
  }
  if (event.type === "execute" && event.target) {
    event.target.executeOffered = true;
  }
  closeTimingWindow();
}

function closeTimingWindow() {
  state.event = null;
  state.eventLock = 0.5;
}

function checkExecuteWindow() {
  if (state.event || state.eventLock > 0 || state.result) return;
  const target = livingEnemies().find(enemy => !enemy.executeOffered && enemy.hp / enemy.maxHp <= 0.22);
  if (!target || !isAlive(heroes.fighter)) return;
  target.executeOffered = true;
  openTimingWindow({ type: "execute", source: heroes.fighter, target, duration: 1.55, damage: 0 });
}

function checkBattleEnd() {
  if (state.result) return;
  if (!Object.values(heroes).some(isAlive)) state.result = "defeat";
  if (!enemies.some(isAlive)) state.result = "victory";
}

function setDestination(unit, worldX, worldY) {
  unit.targetX = clamp(worldX, worldBounds.minX, worldBounds.maxX);
  unit.targetY = clamp(worldY, worldBounds.minY, worldBounds.maxY);
}

function moveUnit(unit, delta) {
  const deltaX = unit.targetX - unit.worldX;
  const deltaY = unit.targetY - unit.worldY;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < 0.05) return;
  const step = Math.min(distance, unit.speed * delta * (unit.dashTime > 0 ? 2.3 : 1));
  unit.worldX += deltaX / distance * step;
  unit.worldY += deltaY / distance * step;
  unit.facingX = deltaX / distance;
  unit.facingY = deltaY / distance;
}

function quickStep(unit, target, amount) {
  unit.worldX += (target.worldX - unit.worldX) * amount;
  unit.worldY += (target.worldY - unit.worldY) * amount;
  unit.dashTime = 0.28;
}

function damageEnemy(enemy, amount, source, color) {
  if (!isAlive(enemy)) return 0;
  const vulnerableBonus = enemy.vulnerable > 0 ? 1.28 : 1;
  const actual = Math.max(1, amount * vulnerableBonus);
  enemy.hp = Math.max(0, enemy.hp - actual);
  enemy.hitFlash = 1;
  addFloater(`-${Math.round(actual)}`, enemy, color || roleColor.danger);
  sprayParticles(enemy.worldX, enemy.worldY, color || roleColor.danger, enemy.hp <= 0 ? 20 : 7);
  return actual;
}

function damageHero(hero, amount, source, color) {
  if (!isAlive(hero)) return 0;
  let damage = Math.max(1, amount);
  if (hero.shield > 0) {
    const blocked = Math.min(hero.shield, damage);
    hero.shield -= blocked;
    damage -= blocked;
    if (blocked > 0) addFloater(`盾 ${Math.round(blocked)}`, hero, roleColor.warning);
  }
  if (damage <= 0) return 0;
  hero.hp = Math.max(0, hero.hp - damage);
  hero.hitFlash = 1;
  addFloater(`-${Math.round(damage)}`, hero, color || roleColor.danger);
  sprayParticles(hero.worldX, hero.worldY, color || roleColor.danger, hero.hp <= 0 ? 18 : 6);
  return damage;
}

function healHero(hero, amount) {
  if (!isAlive(hero)) return 0;
  const before = hero.hp;
  hero.hp = Math.min(hero.maxHp, hero.hp + amount);
  const healed = hero.hp - before;
  if (healed > 0) addFloater(`+${Math.round(healed)}`, hero, roleColor.good);
  sprayParticles(hero.worldX, hero.worldY, roleColor.good, 8);
  return healed;
}

function shieldHero(hero, amount) {
  if (!isAlive(hero)) return;
  hero.shield += amount;
  addFloater(`盾 ${Math.round(amount)}`, hero, roleColor.warning);
}

function useCard(uid) {
  if (state.paused || state.result) return;
  const cardIndex = state.hand.findIndex(cardData => cardData.uid === uid);
  if (cardIndex < 0) return;
  const cardData = state.hand[cardIndex];
  if (!isPlayable(cardData)) return;
  state.cost = Math.max(0, state.cost - cardData.cost);
  state.hand.splice(cardIndex, 1);
  state.discard.push(cardData);
  startCardFocus(cardData);
  cardData.play(cardData);
  renderHud(true);
}

function startCardFocus(cardData) {
  const actor = heroes[cardData.owner];
  if (!actor || !isAlive(actor)) return;
  const duration = cardData.kind === "ultimate" ? 0.95 : cardData.kind === "timing" ? 0.78 : 0.66;
  state.actionFocus = {
    actorId: actor.id,
    timer: duration,
    duration,
    color: actor.color,
    kind: cardData.kind
  };
  actor.castFlash = 1;
  addRing(actor.worldX, actor.worldY, cardData.kind === "ultimate" ? 10 : 6.5, actor.color);
}

function isPlayable(cardData) {
  if (state.cost + 0.001 < cardData.cost) return false;
  if (cardData.kind !== "timing") return true;
  return Boolean(state.event && cardData.windows.includes(state.event.type));
}

function playSteelWall() {
  state.teamGuard = 5.5;
  Object.values(heroes).forEach(hero => shieldHero(hero, hero.id === "tank" ? 86 : 48));
  livingEnemies().forEach(enemy => {
    enemy.taunted = 5.2;
    damageEnemy(enemy, 22, heroes.tank, roleColor.tank);
  });
  addRing(heroes.tank.worldX, heroes.tank.worldY, 11, roleColor.tank);
}

function playTaunt() {
  heroes.tank.castFlash = 1;
  shieldHero(heroes.tank, 58);
  livingEnemies().forEach(enemy => { enemy.taunted = 4.4; });
  addRing(heroes.tank.worldX, heroes.tank.worldY, 8, roleColor.tank);
}

function playShieldRush() {
  const target = closestEnemy(heroes.tank);
  if (!target) return;
  quickStep(heroes.tank, target, 0.32);
  damageEnemy(target, 58, heroes.tank, roleColor.tank);
  shieldHero(heroes.tank, 24);
  addBeam(heroes.tank, target, roleColor.tank, 0.3);
}

function playBrace() {
  const event = state.event;
  if (!event) return;
  shieldHero(heroes.tank, 58);
  damageHero(heroes.tank, event.damage * 0.24, event.source, roleColor.danger);
  closeTimingWindow();
}

function playParry() {
  const event = state.event;
  if (!event) return;
  shieldHero(heroes.tank, 28);
  damageEnemy(event.source, event.damage * 1.2 + 34, heroes.tank, roleColor.warning);
  event.source.stun = 1.1;
  addBeam(heroes.tank, event.source, roleColor.warning, 0.36);
  closeTimingWindow();
}

function playFinalDance() {
  const targets = livingEnemies();
  targets.forEach((target, index) => {
    setTimeout(() => {
      if (!state || !isAlive(target)) return;
      quickStep(heroes.fighter, target, 0.55);
      damageEnemy(target, target.hp / target.maxHp < 0.35 ? 82 : 54, heroes.fighter, roleColor.fighter);
      addBeam(heroes.fighter, target, roleColor.fighter, 0.22);
    }, index * 95);
  });
}

function playDashSlash() {
  const target = lowestEnemy();
  if (!target) return;
  quickStep(heroes.fighter, target, 0.55);
  damageEnemy(target, 64, heroes.fighter, roleColor.fighter);
  addBeam(heroes.fighter, target, roleColor.fighter, 0.28);
}

function playPierce() {
  const target = livingEnemies().find(enemy => enemy.id === "boss") || highestEnemy();
  if (!target) return;
  target.vulnerable = 5.2;
  damageEnemy(target, 42, heroes.fighter, roleColor.fighter);
}

function playDodge() {
  const event = state.event;
  if (!event) return;
  heroes.fighter.crit = true;
  quickStep(heroes.fighter, event.source, -0.22);
  addRing(heroes.fighter.worldX, heroes.fighter.worldY, 5.8, roleColor.fighter);
  closeTimingWindow();
}

function playCounter() {
  const event = state.event;
  if (!event) return;
  damageHero(heroes.fighter, event.damage * 0.18, event.source, roleColor.danger);
  damageEnemy(event.source, 82, heroes.fighter, roleColor.fighter);
  addBeam(heroes.fighter, event.source, roleColor.fighter, 0.36);
  closeTimingWindow();
}

function playExecute() {
  const event = state.event;
  if (!event || !event.target) return;
  damageEnemy(event.target, event.target.maxHp, heroes.fighter, roleColor.fighter);
  quickStep(heroes.fighter, event.target, 0.65);
  closeTimingWindow();
}

function playMassHeal() {
  Object.values(heroes).forEach(hero => {
    healHero(hero, 86);
    shieldHero(hero, 26);
  });
  addRing(heroes.priest.worldX, heroes.priest.worldY, 12, roleColor.good);
}

function playQuickHeal() {
  healHero(lowestHero(), 74);
}

function playBarrier() {
  Object.values(heroes).forEach(hero => shieldHero(hero, hero.id === "tank" ? 42 : 28));
}

function playHolyNova() {
  livingEnemies().forEach(enemy => damageEnemy(enemy, 34, heroes.priest, roleColor.priest));
  Object.values(heroes).forEach(hero => healHero(hero, 22));
  addRing(heroes.priest.worldX, heroes.priest.worldY, 10, roleColor.priest);
}

function draw() {
  context.save();
  context.clearRect(0, 0, view.width, view.height);
  if (state.screenShake > 0) {
    context.translate((Math.random() - 0.5) * state.screenShake * 8, (Math.random() - 0.5) * state.screenShake * 8);
  }
  drawArena();
  drawActionFocus();
  drawCasterWarning();
  drawTimingCue();
  drawBeams();
  drawUnits();
  drawRings();
  drawParticles();
  drawFloaters();
  drawResult();
  context.restore();
}

function drawArena() {
  const skyGradient = context.createLinearGradient(0, 0, 0, view.height);
  skyGradient.addColorStop(0, "#101514");
  skyGradient.addColorStop(1, "#151918");
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, view.width, view.height);

  const corners = [project(18, 22), project(84, 22), project(88, 76), project(16, 76)];
  const floorGradient = context.createLinearGradient(0, corners[0].screenY, 0, corners[2].screenY);
  floorGradient.addColorStop(0, "#25302f");
  floorGradient.addColorStop(0.5, "#202725");
  floorGradient.addColorStop(1, "#171c1b");
  context.fillStyle = floorGradient;
  context.beginPath();
  context.moveTo(corners[0].screenX, corners[0].screenY);
  corners.slice(1).forEach(corner => context.lineTo(corner.screenX, corner.screenY));
  context.closePath();
  context.fill();

  context.strokeStyle = "rgba(242, 241, 232, 0.07)";
  context.lineWidth = 1;
  for (let gridX = 24; gridX <= 82; gridX += 8) {
    const start = project(gridX, 24);
    const end = project(gridX, 74);
    context.beginPath();
    context.moveTo(start.screenX, start.screenY);
    context.lineTo(end.screenX, end.screenY);
    context.stroke();
  }
  for (let gridY = 26; gridY <= 74; gridY += 8) {
    const start = project(18, gridY);
    const end = project(86, gridY);
    context.beginPath();
    context.moveTo(start.screenX, start.screenY);
    context.lineTo(end.screenX, end.screenY);
    context.stroke();
  }

  drawIsoEllipse(61, 50, 13, 9, "rgba(255, 81, 106, 0.08)", "rgba(255, 81, 106, 0.18)");
  drawIsoEllipse(42, 58, 12, 8, "rgba(87, 199, 232, 0.06)", "rgba(87, 199, 232, 0.16)");
}

function drawActionFocus() {
  const focus = state.actionFocus;
  if (!focus) return;
  const actor = heroes[focus.actorId];
  const ratio = clamp(focus.timer / focus.duration, 0, 1);

  context.save();
  context.fillStyle = `rgba(0, 0, 0, ${0.14 * ratio})`;
  context.fillRect(0, 0, view.width, view.height);

  if (isAlive(actor)) {
    const feet = project(actor.worldX, actor.worldY);
    const head = project(actor.worldX, actor.worldY, actor.height + 3);
    const gradient = context.createRadialGradient(head.screenX, head.screenY, 4, head.screenX, head.screenY, view.scale * 12);
    gradient.addColorStop(0, colorAlpha(focus.color, 0.34 * ratio));
    gradient.addColorStop(1, colorAlpha(focus.color, 0));
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(head.screenX, head.screenY, view.scale * 12, 0, twoPi);
    context.fill();

    context.globalAlpha = 0.28 + ratio * 0.35;
    context.strokeStyle = focus.color;
    context.lineWidth = 2.5;
    context.beginPath();
    context.ellipse(feet.screenX, feet.screenY + 2, view.scale * 5.8, view.scale * 2.15, 0, 0, twoPi);
    context.stroke();
  }
  context.restore();
}

function drawUnits() {
  allUnits()
    .filter(isAlive)
    .sort((first, second) => depthValue(first) - depthValue(second))
    .forEach(unit => drawUnit(unit));
}

function drawUnit(unit) {
  const projected = project(unit.worldX, unit.worldY);
  const depth = clamp((depthValue(unit) - 40) / 120, 0, 1);
  const unitScale = view.scale * (0.62 + depth * 0.18);
  const bodyHeight = unit.height * unitScale;
  const bodyWidth = unit.radius * unitScale * 2.15;
  const feetY = projected.screenY;
  const centerY = feetY - bodyHeight * 0.55;
  const hpRatio = clamp(unit.hp / unit.maxHp, 0, 1);
  const focusRatio = state.actionFocus && state.actionFocus.actorId === unit.id
    ? clamp(state.actionFocus.timer / state.actionFocus.duration, 0, 1)
    : 0;

  context.save();
  context.fillStyle = "rgba(0, 0, 0, 0.38)";
  context.beginPath();
  context.ellipse(projected.screenX, feetY + unitScale * 0.22, bodyWidth * 0.72, unitScale * 0.55, 0, 0, twoPi);
  context.fill();

  if (unit.shield > 0 && unit.team === "hero") {
    context.strokeStyle = "rgba(245, 197, 75, 0.85)";
    context.lineWidth = 2.5;
    context.beginPath();
    context.ellipse(projected.screenX, centerY + bodyHeight * 0.18, bodyWidth * 0.76, bodyHeight * 0.6, 0, 0, twoPi);
    context.stroke();
  }

  if (focusRatio > 0) {
    context.globalAlpha = 0.34 + focusRatio * 0.34;
    context.strokeStyle = unit.color;
    context.lineWidth = 3;
    context.shadowColor = unit.color;
    context.shadowBlur = 24;
    context.beginPath();
    context.ellipse(projected.screenX, feetY + 1, bodyWidth * 1.04, unitScale * 0.86, 0, 0, twoPi);
    context.stroke();
    context.globalAlpha = 1;
    context.shadowBlur = 0;
  }

  if (unit.taunted > 0 || unit.vulnerable > 0) {
    context.strokeStyle = unit.taunted > 0 ? roleColor.tank : roleColor.fighter;
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(projected.screenX, feetY + 1, bodyWidth * 0.82, unitScale * 0.68, 0, 0, twoPi);
    context.stroke();
  }

  context.shadowColor = unit.color;
  context.shadowBlur = focusRatio > 0 ? 36 : unit.castFlash > 0 ? 24 : 10;
  context.fillStyle = unit.hitFlash > 0 ? "#ffffff" : unit.color;
  context.beginPath();
  context.roundRect(projected.screenX - bodyWidth / 2, centerY - bodyHeight / 2, bodyWidth, bodyHeight, Math.max(7, unitScale * 0.45));
  context.fill();
  context.shadowBlur = 0;

  if (focusRatio > 0) {
    context.strokeStyle = "rgba(242, 241, 232, 0.95)";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(projected.screenX - bodyWidth / 2 - 3, centerY - bodyHeight / 2 - 3, bodyWidth + 6, bodyHeight + 6, Math.max(8, unitScale * 0.52));
    context.stroke();
  }

  context.fillStyle = unit.team === "hero" ? "#101211" : "#151817";
  context.font = `950 ${Math.max(12, unitScale * 0.95)}px Inter, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(unit.mark, projected.screenX, centerY);

  if (unit.id === "tank") drawShield(projected.screenX - bodyWidth * 0.46, centerY + bodyHeight * 0.08, unitScale, unit.color);
  if (unit.id === "fighter") drawBlade(projected.screenX + bodyWidth * 0.5, centerY, unitScale, unit.color);
  if (unit.id === "boss") drawBlade(projected.screenX - bodyWidth * 0.55, centerY - unitScale * 0.35, unitScale * 1.2, roleColor.danger);

  const barWidth = Math.max(46, bodyWidth * 1.25);
  const barY = centerY - bodyHeight * 0.72;
  context.fillStyle = "rgba(0, 0, 0, 0.58)";
  context.fillRect(projected.screenX - barWidth / 2, barY, barWidth, 6);
  context.fillStyle = hpRatio > 0.42 ? roleColor.good : hpRatio > 0.2 ? roleColor.priest : roleColor.danger;
  context.fillRect(projected.screenX - barWidth / 2, barY, barWidth * hpRatio, 6);

  context.fillStyle = "rgba(242, 241, 232, 0.82)";
  context.font = "850 11px Inter, sans-serif";
  context.fillText(unit.name, projected.screenX, feetY + unitScale * 1.35);
  context.restore();
}

function drawShield(screenX, screenY, unitScale, color) {
  context.save();
  context.fillStyle = "rgba(16, 18, 17, 0.42)";
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(screenX, screenY - unitScale * 0.9);
  context.lineTo(screenX + unitScale * 0.8, screenY - unitScale * 0.35);
  context.lineTo(screenX + unitScale * 0.58, screenY + unitScale * 0.82);
  context.lineTo(screenX, screenY + unitScale * 1.08);
  context.lineTo(screenX - unitScale * 0.58, screenY + unitScale * 0.82);
  context.lineTo(screenX - unitScale * 0.8, screenY - unitScale * 0.35);
  context.closePath();
  context.fill();
  context.stroke();
  context.restore();
}

function drawBlade(screenX, screenY, unitScale, color) {
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 3;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(screenX - unitScale * 0.4, screenY + unitScale * 0.6);
  context.lineTo(screenX + unitScale * 0.8, screenY - unitScale * 1.1);
  context.stroke();
  context.restore();
}

function drawTimingCue() {
  const event = state.event;
  if (!event) return;
  const source = project(event.source.worldX, event.source.worldY);
  const target = project(event.target.worldX, event.target.worldY);
  const ratio = clamp(event.timer / event.duration, 0, 1);
  const pulse = 1 - ratio;
  const warningColor = event.type === "duelist-lunge" ? roleColor.danger : roleColor.warning;
  context.save();
  context.globalAlpha = 0.72;
  context.strokeStyle = warningColor;
  context.lineWidth = 3;
  context.setLineDash([16, 11]);
  context.beginPath();
  context.moveTo(source.screenX, source.screenY);
  context.lineTo(target.screenX, target.screenY);
  context.stroke();
  context.setLineDash([]);
  drawIsoEllipse(event.target.worldX, event.target.worldY, 7 + pulse * 3, 5 + pulse * 2, colorAlpha(warningColor, 0.2 + ratio * 0.2), colorAlpha(warningColor, 0.72));
  context.globalAlpha = 0.92;
  context.strokeStyle = "rgba(242, 241, 232, 0.86)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(target.screenX, target.screenY - 22, 24 + pulse * 10, -Math.PI / 2, -Math.PI / 2 + twoPi * ratio);
  context.stroke();
  context.restore();
}

function drawCasterWarning() {
  if (!state.casterCast) return;
  const cast = state.casterCast;
  const ratio = clamp(cast.timer / 1.35, 0, 1);
  drawIsoEllipse(cast.worldX, cast.worldY, cast.radius, cast.radius * 0.62, `rgba(185, 156, 255, ${0.08 + ratio * 0.08})`, "rgba(185, 156, 255, 0.48)");
}

function drawIsoEllipse(worldX, worldY, radiusX, radiusY, fillStyle, strokeStyle) {
  const projected = project(worldX, worldY);
  context.save();
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(projected.screenX, projected.screenY, radiusX * view.scale * 0.86, radiusY * view.scale * 0.42, 0, 0, twoPi);
  context.fill();
  context.stroke();
  context.restore();
}

function drawBeams() {
  effects.beams.forEach(beam => {
    const from = project(beam.fromX, beam.fromY, 1.5);
    const to = project(beam.toX, beam.toY, 1.5);
    context.globalAlpha = clamp(beam.life / beam.maxLife, 0, 1);
    context.strokeStyle = beam.color;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(from.screenX, from.screenY);
    context.lineTo(to.screenX, to.screenY);
    context.stroke();
  });
  context.globalAlpha = 1;
}

function drawRings() {
  effects.rings.forEach(ring => {
    const alpha = clamp(ring.life / ring.maxLife, 0, 1);
    drawIsoEllipse(ring.worldX, ring.worldY, ring.radius * (1.2 - alpha * 0.2), ring.radius * 0.58, colorAlpha(ring.color, 0.04 * alpha), colorAlpha(ring.color, 0.46 * alpha));
  });
}

function drawParticles() {
  effects.particles.forEach(particle => {
    const projected = project(particle.worldX, particle.worldY, particle.elevation);
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    context.globalAlpha = alpha;
    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(projected.screenX, projected.screenY, particle.size * alpha, 0, twoPi);
    context.fill();
  });
  context.globalAlpha = 1;
}

function drawFloaters() {
  effects.floaters.forEach(floater => {
    const projected = project(floater.worldX, floater.worldY, floater.elevation);
    const alpha = clamp(floater.life / floater.maxLife, 0, 1);
    context.globalAlpha = alpha;
    context.fillStyle = floater.color;
    context.font = "950 14px Inter, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(floater.text, projected.screenX, projected.screenY);
  });
  context.globalAlpha = 1;
}

function drawResult() {
  if (!state.result) return;
  context.save();
  context.fillStyle = "rgba(6, 8, 9, 0.62)";
  context.fillRect(0, 0, view.width, view.height);
  context.fillStyle = state.result === "victory" ? roleColor.good : roleColor.danger;
  context.font = `950 ${Math.min(72, view.width * 0.065)}px Inter, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(state.result === "victory" ? "胜利" : "战败", view.width / 2, view.height / 2);
  context.restore();
}

function updateEffects(delta) {
  effects.beams.forEach(beam => { beam.life -= delta; });
  effects.beams = effects.beams.filter(beam => beam.life > 0);
  effects.rings.forEach(ring => { ring.life -= delta; });
  effects.rings = effects.rings.filter(ring => ring.life > 0);
  effects.particles.forEach(particle => {
    particle.life -= delta;
    particle.worldX += particle.velocityX * delta;
    particle.worldY += particle.velocityY * delta;
    particle.elevation += particle.velocityZ * delta;
    particle.velocityZ -= 9 * delta;
  });
  effects.particles = effects.particles.filter(particle => particle.life > 0);
  effects.floaters.forEach(floater => {
    floater.life -= delta;
    floater.elevation += delta * 5;
  });
  effects.floaters = effects.floaters.filter(floater => floater.life > 0);
}

function addBeam(fromUnit, toUnit, color, duration) {
  effects.beams.push({ fromX: fromUnit.worldX, fromY: fromUnit.worldY, toX: toUnit.worldX, toY: toUnit.worldY, color, life: duration, maxLife: duration });
}

function addRing(worldX, worldY, radius, color) {
  effects.rings.push({ worldX, worldY, radius, color, life: 0.55, maxLife: 0.55 });
}

function addFloater(text, unit, color) {
  effects.floaters.push({ text, worldX: unit.worldX, worldY: unit.worldY, elevation: unit.height + 2.5, color, life: 0.9, maxLife: 0.9 });
}

function sprayParticles(worldX, worldY, color, amount) {
  for (let index = 0; index < amount; index += 1) {
    const angle = Math.random() * twoPi;
    const speed = 3 + Math.random() * 5;
    effects.particles.push({
      worldX,
      worldY,
      elevation: 2.5 + Math.random() * 4,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      velocityZ: 4 + Math.random() * 5,
      size: 2 + Math.random() * 2.4,
      color,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75
    });
  }
}

function renderHud(forceHand) {
  elements.deckCount.textContent = state.deck.length;
  elements.discardCount.textContent = state.discard.length;
  elements.handCount.textContent = `${state.hand.length}/${state.handLimit}`;
  elements.costText.textContent = `${state.cost.toFixed(1)} / ${costMax.toFixed(1)}`;
  elements.costFill.style.width = `${clamp(state.cost / costMax, 0, 1) * 100}%`;
  elements.pauseButton.textContent = state.paused ? "继续" : "暂停";
  renderHandIfNeeded(forceHand);
}

function renderHandIfNeeded(forceHand) {
  const key = [
    state.hand.map(cardData => cardData.uid).join("|"),
    state.event ? state.event.type : "none",
    Math.floor(state.cost * 10),
    state.paused ? "paused" : "run",
    state.result || "open"
  ].join("::");
  if (!forceHand && key === handRenderKey) return;
  handRenderKey = key;
  renderHand();
}

function renderHand() {
  const cardHtml = state.hand.map(cardData => renderCard(cardData)).join("");
  const emptyCount = Math.max(0, state.handLimit - state.hand.length);
  const emptyHtml = Array.from({ length: emptyCount }, (_, index) => `<div class="empty-card">${index === 0 && state.deck.length ? "待抽" : ""}</div>`).join("");
  elements.handCards.innerHTML = cardHtml + emptyHtml;
  elements.handCards.querySelectorAll(".card").forEach(button => {
    button.addEventListener("click", () => useCard(button.dataset.uid));
  });
}

function renderCard(cardData) {
  const playable = isPlayable(cardData);
  const typeName = cardData.kind === "ultimate" ? "大招" : cardData.kind === "timing" ? "时机" : "主动";
  const classes = ["card", cardData.owner, cardData.kind, playable ? "usable" : "disabled"];
  return `
    <button class="${classes.join(" ")}" data-uid="${cardData.uid}" type="button" aria-label="${escapeHtml(cardData.title)}">
      <div class="card-meta"><span>${escapeHtml(roleName[cardData.owner])}</span><span>${typeName}</span></div>
      <div class="card-title">${escapeHtml(cardData.title)}</div>
      <div class="card-cost">cost ${cardData.cost.toFixed(1)}</div>
    </button>`;
}

function project(worldX, worldY, elevation = 0) {
  return {
    screenX: view.originX + (worldX - worldY) * view.scale * 0.9,
    screenY: view.originY + (worldX + worldY) * view.scale * 0.48 - elevation * view.scale,
    scale: view.scale
  };
}

function allUnits() {
  return [...Object.values(heroes), ...enemies];
}

function livingEnemies() {
  return enemies.filter(isAlive);
}

function isAlive(unit) {
  return unit && unit.hp > 0;
}

function depthValue(unit) {
  return unit.worldX + unit.worldY;
}

function worldDistance(firstUnit, secondUnit) {
  return Math.hypot(firstUnit.worldX - secondUnit.worldX, firstUnit.worldY - secondUnit.worldY);
}

function closestEnemy(unit) {
  const targets = livingEnemies();
  if (!targets.length) return null;
  return targets.reduce((closest, enemy) => worldDistance(unit, enemy) < worldDistance(unit, closest) ? enemy : closest, targets[0]);
}

function lowestEnemy() {
  const targets = livingEnemies();
  if (!targets.length) return null;
  return targets.reduce((lowest, enemy) => enemy.hp / enemy.maxHp < lowest.hp / lowest.maxHp ? enemy : lowest, targets[0]);
}

function highestEnemy() {
  const targets = livingEnemies();
  if (!targets.length) return null;
  return targets.reduce((highest, enemy) => enemy.hp > highest.hp ? enemy : highest, targets[0]);
}

function lowestHero() {
  const livingHeroes = Object.values(heroes).filter(isAlive);
  if (!livingHeroes.length) return null;
  return livingHeroes.reduce((lowest, hero) => hero.hp / hero.maxHp < lowest.hp / lowest.maxHp ? hero : lowest, livingHeroes[0]);
}

function chooseHeroTarget(enemy) {
  const livingHeroes = Object.values(heroes).filter(isAlive);
  if (!livingHeroes.length) return null;
  if (enemy.taunted > 0 && isAlive(heroes.tank)) return heroes.tank;
  if (enemy.id === "spearman" && isAlive(heroes.fighter)) return heroes.fighter;
  if (enemy.id === "caster" && isAlive(heroes.priest)) return heroes.priest;
  return isAlive(heroes.tank) ? heroes.tank : livingHeroes[0];
}

function colorAlpha(hex, alpha) {
  const clean = hex.replace("#", "");
  const red = parseInt(clean.slice(0, 2), 16);
  const green = parseInt(clean.slice(2, 4), 16);
  const blue = parseInt(clean.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function bindEvents() {
  window.addEventListener("resize", resizeCanvas);
  elements.pauseButton.addEventListener("click", () => {
    if (state.result) return;
    state.paused = !state.paused;
    renderHud(true);
  });
  elements.restartButton.addEventListener("click", resetGame);
}

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function roundRect(left, top, width, height, radius) {
    const corner = Math.min(radius, width / 2, height / 2);
    this.beginPath();
    this.moveTo(left + corner, top);
    this.arcTo(left + width, top, left + width, top + height, corner);
    this.arcTo(left + width, top + height, left, top + height, corner);
    this.arcTo(left, top + height, left, top, corner);
    this.arcTo(left, top, left + width, top, corner);
    this.closePath();
    return this;
  };
}

resizeCanvas();
bindEvents();
resetGame();
startLoop();