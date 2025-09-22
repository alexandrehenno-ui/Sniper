// Zombz Royale - Ultra complet, mobile friendly (vanilla JS)
// Assets placeholders (rectangles/circles/text), replace by images for production

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// --- GAME CONSTANTS ---
const MAP_W = 400, MAP_H = 700;
const PLAYER_SIZE = 32, BOT_SIZE = 30, CHEST_SIZE = 28;
const BULLET_SIZE = 8, BULLET_SPEED = 8;
const BOT_COUNT = 7, CHEST_COUNT = 4;
const MOB_SPAWN_INTERVAL = 3000;
const CHEST_SPAWN_INTERVAL = 7000;
const WEAPONS = [
  {name:'Pistol', dmg:10, ammo:12, reload:1200, color:'#fff'},
  {name:'Shotgun', dmg:25, ammo:4, reload:1800, color:'#ffe49c'},
  {name:'SMG', dmg:7, ammo:24, reload:1500, color:'#c3f'},
  {name:'Rifle', dmg:18, ammo:6, reload:1700, color:'#4cf'},
];
const CHEST_LOOT = [
  {type:'weapon', weapon:WEAPONS[1]},
  {type:'weapon', weapon:WEAPONS[2]},
  {type:'weapon', weapon:WEAPONS[3]},
  {type:'heal', value:25},
  {type:'ammo', value:10},
];

// --- GAME STATE ---
let player, bots, bullets, chests, score, gameOver, lastBotSpawn, lastChestSpawn;
// --- UI Elements ---
const healthInner = document.getElementById('health-inner');
const scoreDiv = document.getElementById('score');
const inventoryDiv = document.getElementById('inventory');
const gameOverDiv = document.getElementById('game-over');
const finalScoreDiv = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// --- CONTROLS STATE ---
let keys = {up:false, down:false, left:false, right:false};
let shootPressed = false, switchPressed = false, openPressed = false, reloadPressed = false;
let lastShot = 0, lastReload = 0;

// --- MOBILE CONTROLS ---
document.getElementById('up-btn').ontouchstart = ()=>keys.up=true;
document.getElementById('up-btn').ontouchend = ()=>keys.up=false;
document.getElementById('down-btn').ontouchstart = ()=>keys.down=true;
document.getElementById('down-btn').ontouchend = ()=>keys.down=false;
document.getElementById('left-btn').ontouchstart = ()=>keys.left=true;
document.getElementById('left-btn').ontouchend = ()=>keys.left=false;
document.getElementById('right-btn').ontouchstart = ()=>keys.right=true;
document.getElementById('right-btn').ontouchend = ()=>keys.right=false;
document.getElementById('shoot-btn').ontouchstart = ()=>shootPressed=true;
document.getElementById('shoot-btn').ontouchend = ()=>shootPressed=false;
document.getElementById('switch-btn').ontouchstart = ()=>switchPressed=true;
document.getElementById('switch-btn').ontouchend = ()=>switchPressed=false;
document.getElementById('open-btn').ontouchstart = ()=>openPressed=true;
document.getElementById('open-btn').ontouchend = ()=>openPressed=false;
document.getElementById('reload-btn').ontouchstart = ()=>reloadPressed=true;
document.getElementById('reload-btn').ontouchend = ()=>reloadPressed=false;

restartBtn.onclick = ()=>startGame();

// --- DESKTOP CONTROLS ---
window.addEventListener('keydown', e => {
  if(e.key==='w') keys.up=true;
  if(e.key==='s') keys.down=true;
  if(e.key==='a') keys.left=true;
  if(e.key==='d') keys.right=true;
  if(e.key===' ') shootPressed=true;
  if(e.key==='e') openPressed=true;
  if(e.key==='r') reloadPressed=true;
  if(e.key==='q') switchPressed=true;
});
window.addEventListener('keyup', e => {
  if(e.key==='w') keys.up=false;
  if(e.key==='s') keys.down=false;
  if(e.key==='a') keys.left=false;
  if(e.key==='d') keys.right=false;
  if(e.key===' ') shootPressed=false;
  if(e.key==='e') openPressed=false;
  if(e.key==='r') reloadPressed=false;
  if(e.key==='q') switchPressed=false;
});

// --- GAME FUNCTIONS ---
function startGame() {
  player = {
    x: MAP_W/2, y: MAP_H-80, size: PLAYER_SIZE,
    dx: 0, dy: 0,
    health: 100, maxHealth: 100,
    weapon: {...WEAPONS[0]}, // copy object
    weapons: [{...WEAPONS[0]}],
    ammo: 20,
    reload: false,
    targetDir: {x:0,y:-1},
    kills: 0,
  };
  bots = [];
  bullets = [];
  chests = [];
  score = 0;
  gameOver = false;
  lastBotSpawn = Date.now();
  lastChestSpawn = Date.now();
  updateUI();
  gameOverDiv.style.display = 'none';
  requestAnimationFrame(gameLoop);
}

function spawnBot() {
  // Spawn at random edge
  let edge = Math.floor(Math.random()*4);
  let x = edge<2 ? (edge===0?0:MAP_W) : Math.random()*MAP_W;
  let y = edge>=2 ? (edge===2?0:MAP_H) : Math.random()*MAP_H;
  bots.push({
    x, y, size: BOT_SIZE,
    health: 40+Math.random()*30,
    speed: 1.5+Math.random()*1.2,
    state: "patrol",
    target: {x:Math.random()*MAP_W, y:Math.random()*MAP_H},
    weapon: WEAPONS[Math.floor(Math.random()*WEAPONS.length)],
    reload: false,
    ammo: Math.floor(4+Math.random()*10),
    lastShot: 0,
    loot: Math.random()<0.5?CHEST_LOOT[Math.floor(Math.random()*CHEST_LOOT.length)]:null,
  });
}

function spawnChest() {
  let x = Math.random()*(MAP_W-CHEST_SIZE), y = Math.random()*(MAP_H-CHEST_SIZE);
  chests.push({
    x, y, size: CHEST_SIZE,
    opened: false,
    loot: CHEST_LOOT[Math.floor(Math.random()*CHEST_LOOT.length)]
  });
}

function updateUI() {
  healthInner.style.width = (player.health/player.maxHealth*100)+'%';
  scoreDiv.textContent = "Score: "+score;
  let inv = player.weapons.map((w,i)=>{
    let sel = (player.weapon.name===w.name)?"<b>["+w.name+"]</b>":w.name;
    return sel+" ("+w.ammo+" ammo)";
  }).join(' | ');
  inventoryDiv.innerHTML = inv;
}

// --- MAIN GAME LOOP ---
function gameLoop() {
  if(gameOver) return;
  let now = Date.now();

  // Spawns
  if(bots.length < BOT_COUNT && now-lastBotSpawn>MOB_SPAWN_INTERVAL) {
    spawnBot(); lastBotSpawn = now;
  }
  if(chests.length < CHEST_COUNT && now-lastChestSpawn>CHEST_SPAWN_INTERVAL) {
    spawnChest(); lastChestSpawn = now;
  }

  // Player Movement
  let speed = 3.2;
  player.dx = (keys.right?1:0)-(keys.left?1:0);
  player.dy = (keys.down?1:0)-(keys.up?1:0);
  let len = Math.sqrt(player.dx**2+player.dy**2)||1;
  player.x += player.dx/len*speed;
  player.y += player.dy/len*speed;
  player.x = Math.max(0,Math.min(MAP_W-player.size,player.x));
  player.y = Math.max(0,Math.min(MAP_H-player.size,player.y));
  if(player.dx||player.dy) player.targetDir={x:player.dx/len,y:player.dy/len};

  // Switch weapon
  if(switchPressed) {
    let idx = player.weapons.findIndex(w=>w.name===player.weapon.name);
    idx = (idx+1)%player.weapons.length;
    player.weapon = player.weapons[idx];
    switchPressed = false;
    updateUI();
  }

  // Reload weapon (player)
  if(reloadPressed && !player.reload && player.weapon.ammo<player.weapon.ammo+player.ammo) {
    player.reload = true;
    lastReload = now;
    reloadPressed = false;
    setTimeout(()=>{
      let need = player.weapon.ammo-player.weapon.ammo;
      let got = Math.min(need,player.ammo);
      player.weapon.ammo += got;
      player.ammo -= got;
      player.reload = false;
      updateUI();
    },player.weapon.reload);
  }

  // Shoot (player)
  if(shootPressed && !player.reload && now-lastShot>350 && player.weapon.ammo>0) {
    let dir = player.targetDir;
    bullets.push({
      x: player.x+player.size/2-BULLET_SIZE/2,
      y: player.y+player.size/2-BULLET_SIZE/2,
      dx: dir.x*BULLET_SPEED,
      dy: dir.y*BULLET_SPEED,
      owner: 'player',
      dmg: player.weapon.dmg,
      color: player.weapon.color
    });
    player.weapon.ammo--;
    lastShot = now;
    updateUI();
  }

  // Open chest
  chests.forEach((c,i)=>{
    if(!c.opened && openPressed && collide(player,c)) {
      c.opened=true;
      let loot = c.loot;
      if(loot.type==='weapon') {
        let exists = player.weapons.find(w=>w.name===loot.weapon.name);
        if(!exists) player.weapons.push({...loot.weapon});
      }
      if(loot.type==='heal') {
        player.health = Math.min(player.maxHealth,player.health+loot.value);
      }
      if(loot.type==='ammo') {
        player.ammo += loot.value;
      }
      openPressed = false;
      updateUI();
    }
  });

  // --- Bots Logic ---
  bots.forEach((bot,i)=>{
    if(bot.health<=0) {
      score+=25;
      player.kills++;
      if(bot.loot) spawnChestLoot(bot.x,bot.y,bot.loot);
      bots.splice(i,1);
      updateUI();
      return;
    }
    // Simple AI: chase player if close, else patrol
    let dist = distance(bot,player);
    if(dist<160) {
      bot.state = "attack";
      let angle = Math.atan2(player.y-bot.y,player.x-bot.x);
      bot.x += Math.cos(angle)*bot.speed;
      bot.y += Math.sin(angle)*bot.speed;
      // Shoot at player
      if(now-bot.lastShot>700 && bot.ammo>0) {
        let bx = bot.x+bot.size/2-BULLET_SIZE/2;
        let by = bot.y+bot.size/2-BULLET_SIZE/2;
        let dx = (player.x-bot.x)/dist*BULLET_SPEED;
        let dy = (player.y-bot.y)/dist*BULLET_SPEED;
        bullets.push({
          x: bx, y: by, dx, dy,
          owner:'bot', dmg:bot.weapon.dmg, color:bot.weapon.color
        });
        bot.ammo--;
        bot.lastShot = now;
      }
    } else {
      bot.state = "patrol";
      let tdist = distance(bot,bot.target);
      if(tdist<10) bot.target={x:Math.random()*MAP_W,y:Math.random()*MAP_H};
      let angle = Math.atan2(bot.target.y-bot.y,bot.target.x-bot.x);
      bot.x += Math.cos(angle)*bot.speed/2;
      bot.y += Math.sin(angle)*bot.speed/2;
    }
  });

  // --- Bullets Logic ---
  bullets.forEach((b,j)=>{
    b.x += b.dx; b.y += b.dy;
    // Out of bounds
    if(b.x<0||b.x>MAP_W||b.y<0||b.y>MAP_H) {
      bullets.splice(j,1); return;
    }
    // Player hit by bot bullet
    if(b.owner==='bot' && collideRect(player,{x:b.x,y:b.y,size:BULLET_SIZE})) {
      player.health -= b.dmg;
      bullets.splice(j,1);
      if(player.health<=0) endGame();
      updateUI();
      return;
    }
    // Bot hit by player bullet
    bots.forEach((bot,i)=>{
      if(b.owner==='player' && collideRect(bot,{x:b.x,y:b.y,size:BULLET_SIZE})) {
        bot.health -= b.dmg;
        bullets.splice(j,1);
        score+=10;
        updateUI();
        return;
      }
    });
  });

  // --- Drawing ---
  ctx.clearRect(0,0,MAP_W,MAP_H);
  // Background
  ctx.fillStyle="#2c332b";
  ctx.fillRect(0,0,MAP_W,MAP_H);

  // Chests
  chests.forEach(c=>{
    ctx.save();
    ctx.globalAlpha = c.opened?0.3:1;
    ctx.fillStyle="#ffd700";
    ctx.fillRect(c.x,c.y,c.size,c.size);
    ctx.strokeStyle="#a68500";
    ctx.strokeRect(c.x,c.y,c.size,c.size);
    ctx.restore();
  });

  // Bots
  bots.forEach(b=>{
    ctx.save();
    ctx.beginPath();
    ctx.arc(b.x+b.size/2,b.y+b.size/2,b.size/2,0,2*Math.PI);
    ctx.fillStyle="#8f2";
    ctx.fill();
    ctx.strokeStyle="#373";
    ctx.stroke();
    // Health bar
    ctx.fillStyle="#e74c3c";
    let hw = b.size*(b.health/70);
    ctx.fillRect(b.x,b.y-9,hw,6);
    ctx.restore();
  });

  // Bullets
  bullets.forEach(b=>{
    ctx.save();
    ctx.fillStyle=b.color;
    ctx.fillRect(b.x,b.y,BULLET_SIZE,BULLET_SIZE);
    ctx.restore();
  });

  // Player
  ctx.save();
  ctx.beginPath();
  ctx.arc(player.x+player.size/2,player.y+player.size/2,player.size/2,0,2*Math.PI);
  ctx.fillStyle="#09f";
  ctx.fill();
  ctx.strokeStyle="#fff";
  ctx.stroke();
  // Player health bar
  ctx.fillStyle="#e74c3c";
  let pwh = player.size*(player.health/player.maxHealth);
  ctx.fillRect(player.x,player.y-9,pwh,6);
  ctx.restore();

  requestAnimationFrame(gameLoop);
}

function collide(a,b) {
  return Math.abs(a.x+PLAYER_SIZE/2-b.x-CHEST_SIZE/2)<(PLAYER_SIZE+CHEST_SIZE)/2 &&
         Math.abs(a.y+PLAYER_SIZE/2-b.y-CHEST_SIZE/2)<(PLAYER_SIZE+CHEST_SIZE)/2;
}
function collideRect(a,b) {
  return a.x < b.x+b.size && a.x+a.size > b.x &&
         a.y < b.y+b.size && a.y+a.size > b.y;
}
function distance(a,b) {
  return Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2);
}
function spawnChestLoot(x,y,loot) {
  chests.push({
    x: x, y: y, size: CHEST_SIZE,
    opened:false,
    loot
  });
}
function endGame() {
  gameOver = true;
  gameOverDiv.style.display = 'block';
  finalScoreDiv.textContent = 'Score: '+score;
}

// --- START ---
startGame();
