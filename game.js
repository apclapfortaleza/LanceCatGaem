// =============================================================================
// GAME.JS — Main game engine for Whiskers of Identity
// =============================================================================

(() => {
  "use strict";

  // -------------------------------------------------------------------------
  // Constants
  // -------------------------------------------------------------------------
  const TILE = 32;
  const GRAVITY = -0.42;
  const JUMP_FORCE = 11;
  const MOVE_SPEED = 3.2;
  const PLAYER_SCALE = 3;
  const NPC_SCALE = 3;
  const CAMERA_LERP = 0.08;
  const TYPEWRITER_SPEED = 28;

  // Toggle hitbox debug rendering (set to true to see all hitboxes)
  const SHOW_HITBOXES = false;

  // -------------------------------------------------------------------------
  // Viewport & Zoom Configuration
  // -------------------------------------------------------------------------
  // Adjust these values to zoom in or out on different devices.
  // Values > 1 mean ZOOM IN. Values < 1 mean ZOOM OUT.
  const VIEWPORT_CONFIG = {
    desktop: 1.5, // Used for large screens (e.g. 1.5x zoom)
    tablet: 1.2,  // Used for medium screens
    mobile: 1.0   // Used for small screens
  };

  function getViewportScale() {
    const w = window.innerWidth;
    if (w <= 600) return VIEWPORT_CONFIG.mobile;
    if (w <= 1024) return VIEWPORT_CONFIG.tablet;
    return VIEWPORT_CONFIG.desktop;
  }

  function getViewWidth() {
    return window.innerWidth / getViewportScale();
  }

  function getViewHeight() {
    return window.innerHeight / getViewportScale();
  }

  // -------------------------------------------------------------------------
  // Mobile / Touch Detection
  // -------------------------------------------------------------------------
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  let devicePixelRatio = window.devicePixelRatio || 1;

  // -------------------------------------------------------------------------
  // DOM Elements
  // -------------------------------------------------------------------------
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const loadingScreen = document.getElementById("loading-screen");
  const loadingBar = document.getElementById("loading-bar");
  const loadingText = document.getElementById("loading-text");
  const titleScreen = document.getElementById("title-screen");
  const btnStart = document.getElementById("btn-start");
  const btnRestart = document.getElementById("btn-restart");
  const roomTitleEl = document.getElementById("room-title");
  const roomNameEl = document.getElementById("room-name");
  const roomSubtitleEl = document.getElementById("room-subtitle");
  const dialogueBox = document.getElementById("dialogue-box");
  const dialogueSpeaker = document.getElementById("dialogue-speaker");
  const dialogueText = document.getElementById("dialogue-text");
  const dialogueContinue = document.getElementById("dialogue-continue");
  const dialogueSkip = document.getElementById("dialogue-skip");
  const interactPrompt = document.getElementById("interact-prompt");
  const journalPanel = document.getElementById("journal-panel");
  const journalEntries = document.getElementById("journal-entries");
  const memoryToast = document.getElementById("memory-toast");
  const toastText = document.getElementById("toast-text");
  const transitionOverlay = document.getElementById("transition-overlay");
  const hud = document.getElementById("hud");
  const hudRoom = document.getElementById("hud-room");
  const hudMemories = document.getElementById("hud-memories");
  const gameComplete = document.getElementById("game-complete");
  const completeMemories = document.getElementById("complete-memories");

  // -------------------------------------------------------------------------
  // Game State
  // -------------------------------------------------------------------------
  let gameState = "loading";
  let currentRoom = 0;
  let level = null;

  // Quest state
  let questPhase = 0;
  // 0 = not started (will auto-trigger wakeUp)
  // 1 = wakeUp monologue done, player can explore — NPC shows "?"
  // 2 = talked to NPC once (shocked dialogue)
  // 3 = talked to NPC twice (amazed dialogue)
  // 4 = talked to NPC third time (directions dialogue)
  // 5 = NPC done, player must find ID to the right
  // 6 = found ID, confirmation dialogue
  // 7 = ID confirmed, stage complete

  // Player
  const player = {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    w: 0, h: 0, d: TILE,
    onGround: false,
    facing: 1,
    frameIndex: 0,
    frameTick: 0,
    isMoving: false,
  };

  const camera = { x: 0, y: 0 };
  const sprites = {};
  const spriteFrames = {};

  let activeNPCs = [];
  let nearbyNPC = null;
  let nearbyQuestItem = null;

  // Dialogue
  let dialogueQueue = [];
  let dialogueIndex = 0;
  let typewriterText = "";
  let typewriterIndex = 0;
  let typewriterTimer = null;
  let dialogueComplete = false;
  let onDialogueEnd = null;

  // Quest items
  let questItems = [];
  let collectedMemories = [];

  // Particles
  let particles = [];

  // Input
  const keys = {};

  // Touch state
  const touchKeys = {};

  // -------------------------------------------------------------------------
  // Sprite Loading
  // -------------------------------------------------------------------------
  const SPRITE_MANIFEST = [
    { key: "player_idle", path: "AllCatsDemo/BlackCat/IdleCatb.png" },
    { key: "player_jump", path: "AllCatsDemo/BlackCat/JumpCabt.png" },
    { key: "white_idle", path: "AllCatsDemo/White/IdleCatttt.png" },
    { key: "white_jump", path: "AllCatsDemo/White/JumpCattttt.png" },
    { key: "trashbin", path: "assets/trashbin.png" },
    { key: "lamp", path: "assets/lamp.png" },
    { key: "graffiti1", path: "assets/graffiti.png" },
    { key: "graffiti2", path: "assets/graffiti2.png" },
    { key: "graffiti3", path: "assets/graffiti3.png" },
    { key: "id_card", path: "assets/id.png" },
    { key: "trash_pile", path: "assets/trash.png" },
    { key: "rock", path: "assets/rock.png" },
    { key: "window_sprite", path: "assets/window.png" },
    { key: "boxes", path: "assets/boxes.png" },
    { key: "love", path: "assets/love.png" },
    { key: "posters", path: "assets/posters.png" },
    { key: "posters2", path: "assets/posters2.png" },
    { key: "trashbags", path: "assets/trashbags.png" },
  ];

  const NPC_SPRITE_MAP = { alley_cat: "white" };

  function loadSprites() {
    return new Promise((resolve) => {
      let loaded = 0;
      const total = SPRITE_MANIFEST.length;

      function checkLoaded() {
        loaded++;
        const pct = Math.round((loaded / total) * 100);
        loadingBar.style.width = pct + "%";
        loadingText.textContent = `Loading sprites... ${loaded}/${total}`;
        if (loaded === total) {
          const pf = spriteFrames["player_idle"];
          player.h = TILE * PLAYER_SCALE; 
          player.w = pf && pf.h > 0 ? player.h * (pf.w / pf.h) : TILE * PLAYER_SCALE;
          resolve();
        }
      }

      SPRITE_MANIFEST.forEach((entry) => {
        const img = new Image();
        img.onload = () => {
          sprites[entry.key] = img;
          const frameH = img.height;
          // Set frame width to frame height for cat squares, default image width for props
          const frameW = (entry.key.includes("_idle") || entry.key.includes("_jump")) ? frameH : img.width;
          const frameCount = (entry.key.includes("_idle") || entry.key.includes("_jump")) && frameW > 0 ? Math.round(img.width / frameW) : 1;
          
          spriteFrames[entry.key] = { w: frameW, h: frameH, count: frameCount };
          checkLoaded();
        };
        img.onerror = () => {
          console.warn("Failed to load:", entry.path);
          checkLoaded();
        };
        img.src = entry.path;
      });
    });
  }

  // -------------------------------------------------------------------------
  // Drawing Helpers
  // -------------------------------------------------------------------------
  function drawSprite(key, frameIndex, x, y, scale, flip) {
    const img = sprites[key];
    const info = spriteFrames[key];
    if (!img || !info) return;
    const fi = frameIndex % info.count;
    const sx = fi * info.w;
    
    // Calculate display dimensions. scale indicates how many TILEs tall the sprite should be.
    const dh = TILE * scale;
    const dw = dh * (info.w / info.h);
    
    ctx.save();
    if (flip) {
      ctx.translate(x + dw, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, 0, info.w, info.h, 0, 0, dw, dh);
    } else {
      ctx.drawImage(img, sx, 0, info.w, info.h, x, y, dw, dh);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Level Loading
  // -------------------------------------------------------------------------
  function loadRoom(roomIndex) {
    currentRoom = roomIndex;
    level = LEVELS[roomIndex];

    player.x = level.playerSpawn.x * TILE;
    player.y = level.playerSpawn.y * TILE;
    player.z = 0;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    player.onGround = false;

    activeNPCs = level.npcs.map((npc) => ({
      ...npc,
      worldX: npc.x * TILE,
      worldY: npc.y * TILE,
      frameIndex: 0,
      frameTick: 0,
      currentPhaseIndex: 0,
    }));

    questItems = (level.questItems || []).map((item) => ({
      ...item,
      worldX: item.x * TILE,
      worldY: item.y * TILE,
      collected: false,
      bobOffset: Math.random() * Math.PI * 2,
    }));

    initParticles();

    camera.x = player.x - getViewWidth() / 2;
    camera.y = (player.y - player.z) - getViewHeight() / 2;
    clampCamera();

    hudRoom.textContent = level.name;
    hudMemories.textContent = "";

    showRoomTitle(level.name, level.subtitle);
  }

  function showRoomTitle(name, sub) {
    roomNameEl.textContent = name;
    roomSubtitleEl.textContent = sub;
    roomTitleEl.classList.remove("hidden");
    roomTitleEl.classList.add("visible");
    setTimeout(() => {
      roomTitleEl.classList.remove("visible");
      setTimeout(() => roomTitleEl.classList.add("hidden"), 1000);
    }, 3000);
  }

  // -------------------------------------------------------------------------
  // Quest System
  // -------------------------------------------------------------------------
  function startQuest() {
    // Phase 0: Auto-play wakeup monologue after a short delay
    questPhase = 0;
    setTimeout(() => {
      startDialogueFromQuest(QUEST_DIALOGUES.wakeUp, () => {
        questPhase = 1;
        showHint("Explore the alley... there's another cat nearby →");
      });
    }, 2000);
  }

  function advanceQuestNPC(npc) {
    const phases = npc.questPhases;
    if (!phases || npc.currentPhaseIndex >= phases.length) return;

    const phaseKey = phases[npc.currentPhaseIndex];
    const dialogueData = QUEST_DIALOGUES[phaseKey];
    if (!dialogueData) return;

    npc.currentPhaseIndex++;
    questPhase++;

    startDialogueFromQuest(dialogueData, () => {
      if (questPhase === 4) {
        // After talking — NPC said "go right"
        questPhase = 5;
        showHint("Head RIGHT to find your things →");
      }
    });
  }

  function pickUpQuestItem(item) {
    if (item.collected) return;
    item.collected = true;

    const dialogueData = QUEST_DIALOGUES[item.dialogue];
    if (dialogueData) {
      questPhase = 6;
      startDialogueFromQuest(dialogueData, () => {
        questPhase = 7;
        collectedMemories.push("Your student ID — Lance Art P. Fortaleza, BSIT, Asia Pacific College");
        showMemoryToast("Identity confirmed: Lance Art P. Fortaleza");
        setTimeout(() => {
          showStageComplete();
        }, 2000);
      });
    }
  }

  function showHint(text) {
    toastText.textContent = text;
    memoryToast.classList.remove("hidden");
    memoryToast.classList.add("visible");
    setTimeout(() => {
      memoryToast.classList.remove("visible");
      setTimeout(() => memoryToast.classList.add("hidden"), 400);
    }, 4000);
  }

  function showStageComplete() {
    gameState = "complete";
    completeMemories.innerHTML = `
      <div class="complete-memory">✦ You woke up as a cat in a dark alley</div>
      <div class="complete-memory">✦ You met an alley cat who was shocked by your transformation</div>
      <div class="complete-memory">✦ You discovered you can speak cat language</div>
      <div class="complete-memory">✦ The alley cat pointed you toward scattered belongings</div>
      <div class="complete-memory">✦ You found your student ID: Lance Art P. Fortaleza</div>
      <div class="complete-memory">✦ BSIT student at Asia Pacific College, Makati City</div>
      <div class="complete-memory" style="margin-top:12px; color:#fff;">Next: Find out HOW you transformed... (Coming soon)</div>
    `;
    gameComplete.classList.remove("hidden");
    gameComplete.classList.add("visible");
  }

  // -------------------------------------------------------------------------
  // Physics & Collision
  // -------------------------------------------------------------------------
  function getPlatformRects() {
    return level.platforms || [];
  }

  function updatePlayer(dt) {
    if (gameState !== "playing") return;

    let moveX = 0;
    if (keys["ArrowLeft"] || keys["KeyA"] || touchKeys["left"]) moveX = -1;
    if (keys["ArrowRight"] || keys["KeyD"] || touchKeys["right"]) moveX = 1;

    let moveY = 0;
    if (keys["ArrowUp"] || keys["KeyW"] || touchKeys["up"]) moveY = -1;
    if (keys["ArrowDown"] || keys["KeyS"] || touchKeys["down"]) moveY = 1;

    player.vx = moveX * MOVE_SPEED;
    player.vy = moveY * MOVE_SPEED;
    
    player.isMoving = moveX !== 0 || moveY !== 0;
    if (moveX !== 0) player.facing = moveX;

    if ((keys["Space"] || touchKeys["jump"]) && player.onGround) {
      player.vz = JUMP_FORCE;
      player.onGround = false;
    }

    // Apply gravity
    player.vz += GRAVITY;
    if (player.vz < -15) player.vz = -15;

    // Move X
    player.x += player.vx;
    // Move Y
    player.y += player.vy;

    const platforms = getPlatformRects();
    
    // Bounds for X/Y
    let worldW = level.width * TILE;
    if (questPhase < 5 && level.lockedWidth) {
      worldW = level.lockedWidth * TILE;
    }

    const minY = (level.minDepth || 8) * TILE;
    const maxY = (level.maxDepth || 14) * TILE;
    
    if (player.x < 0) player.x = 0;
    if (player.x + player.w > worldW) player.x = worldW - player.w;
    
    if (player.y < minY) player.y = minY;
    if (player.y > maxY) player.y = maxY;
    
    // Move Z
    player.z += player.vz;
    player.onGround = false;

    // Floor collision
    let currentFloor = 0;
    
    for (const plat of platforms) {
      const platX = plat.x * TILE;
      const platY = plat.y * TILE;
      const platW = plat.w * TILE;
      const platD = plat.d * TILE;
      const platH = (plat.z || 0) * TILE; // Z is height

      if (boxOverlap(player.x, player.y, player.w, player.d, platX, platY, platW, platD)) {
        if (player.z - player.vz >= platH - 4) { 
            // Was above platform, falling onto it
            currentFloor = Math.max(currentFloor, platH);
        } else {
            // Hit side -> Push out
            if (moveX > 0) player.x -= Math.abs(player.vx);
            else if (moveX < 0) player.x += Math.abs(player.vx);
            
            if (moveY > 0) player.y -= Math.abs(player.vy);
            else if (moveY < 0) player.y += Math.abs(player.vy);
        }
      }
    }

    if (player.z <= currentFloor) {
      player.z = currentFloor;
      player.vz = 0;
      player.onGround = true;
    }

    // Decoration hitbox collision
    if (level.decorations) {
      for (const deco of level.decorations) {
        if (!deco.hitbox) continue;
        const hb = deco.hitbox;

        // Skip collision if player is jumping above the hitbox height
        // hitbox.z = height in tiles the object reaches (default 2)
        const hitboxZ = (hb.z !== undefined ? hb.z : 2) * TILE;
        if (player.z > hitboxZ) continue;

        let hx = (deco.x + (hb.ox || 0)) * TILE;
        let hy = (deco.y + (hb.oy || 0)) * TILE;
        let hw = (hb.w || 2) * TILE;
        let hh = (hb.h || 2) * TILE;

        // Support negative h (extends upward from anchor)
        if (hh < 0) { hy = hy + hh; hh = -hh; }
        if (hw < 0) { hx = hx + hw; hw = -hw; }

        if (boxOverlap(player.x, player.y, player.w, player.d, hx, hy, hw, hh)) {
          // Push player out of the hitbox
          const overlapLeft = (player.x + player.w) - hx;
          const overlapRight = (hx + hw) - player.x;
          const overlapTop = (player.y + player.d) - hy;
          const overlapBottom = (hy + hh) - player.y;

          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
          if (minOverlap === overlapLeft) player.x = hx - player.w;
          else if (minOverlap === overlapRight) player.x = hx + hw;
          else if (minOverlap === overlapTop) player.y = hy - player.d;
          else player.y = hy + hh;
        }
      }
    }

    player.frameTick++;
    const animSpeed = player.isMoving ? 6 : 10;
    if (player.frameTick >= animSpeed) {
      player.frameTick = 0;
      player.frameIndex++;
    }

    // Check nearby NPC
    nearbyNPC = null;
    if (questPhase >= 1 && questPhase <= 4) {
      for (const npc of activeNPCs) {
        const dist = Math.abs((player.x + player.w / 2) - (npc.worldX + player.w / 2));
        const distY = Math.abs((player.y + player.d / 2) - (npc.worldY + player.d / 2));
        if (dist < TILE * 3 && distY < TILE * 3) {
          if (npc.currentPhaseIndex < npc.questPhases.length) {
            nearbyNPC = npc;
          }
          break;
        }
      }
    }

    // Check nearby quest item
    nearbyQuestItem = null;
    if (questPhase >= 5) {
      for (const item of questItems) {
        if (item.collected) continue;
        const dist = Math.abs((player.x + player.w / 2) - (item.worldX + TILE / 2));
        const distY = Math.abs((player.y + player.d / 2) - (item.worldY + TILE / 2));
        if (dist < TILE * 2 && distY < TILE * 2) {
          nearbyQuestItem = item;
          break;
        }
      }
    }

    // Show/hide interaction prompt
    if (nearbyNPC || nearbyQuestItem) {
      const promptText = nearbyQuestItem ? "Press E to pick up" : "Press E to talk";
      interactPrompt.querySelector("span").textContent = promptText;
      interactPrompt.classList.remove("hidden");
      interactPrompt.classList.add("visible");
    } else {
      interactPrompt.classList.remove("visible");
      if (!interactPrompt.classList.contains("hidden")) {
        setTimeout(() => interactPrompt.classList.add("hidden"), 300);
      }
    }
  }

  function boxOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------
  function updateCamera() {
    // Use CSS pixel dimensions for camera, scaled by the viewport config
    const viewW = getViewWidth();
    const viewH = getViewHeight();
    const targetX = player.x + player.w / 2 - viewW / 2;
    const targetY = player.y + player.h / 2 - viewH / 2;
    camera.x += (targetX - camera.x) * CAMERA_LERP;
    camera.y += (targetY - camera.y) * CAMERA_LERP;
    clampCamera();
  }

  function clampCamera() {
    let worldW = level.width * TILE;
    if (questPhase < 5 && level.lockedWidth) {
      worldW = level.lockedWidth * TILE;
    }
    const worldH = level.height * TILE;
    const viewW = getViewWidth();
    const viewH = getViewHeight();

    camera.x = Math.max(0, Math.min(camera.x, worldW - viewW));
    camera.y = Math.max(0, Math.min(camera.y, worldH - viewH));
    if (worldW < viewW) camera.x = (worldW - viewW) / 2;
    if (worldH < viewH) camera.y = (worldH - viewH) / 2;
  }

  // -------------------------------------------------------------------------
  // Dialogue System
  // -------------------------------------------------------------------------
  function startDialogueFromQuest(lines, onEnd) {
    if (gameState !== "playing" && gameState !== "playing") return;
    gameState = "dialogue";
    dialogueQueue = lines;
    dialogueIndex = 0;
    onDialogueEnd = onEnd || null;

    interactPrompt.classList.remove("visible");
    interactPrompt.classList.add("hidden");

    showDialogueLine();
  }

  function showDialogueLine() {
    if (dialogueIndex >= dialogueQueue.length) {
      closeDialogue();
      return;
    }

    const line = dialogueQueue[dialogueIndex];
    dialogueSpeaker.textContent = line.speaker;
    dialogueText.textContent = "";
    dialogueContinue.style.visibility = "hidden";

    dialogueBox.classList.remove("hidden");
    dialogueBox.classList.add("visible");

    typewriterText = line.text;
    typewriterIndex = 0;
    dialogueComplete = false;

    clearInterval(typewriterTimer);
    typewriterTimer = setInterval(() => {
      typewriterIndex++;
      dialogueText.textContent = typewriterText.substring(0, typewriterIndex);
      if (typewriterIndex >= typewriterText.length) {
        clearInterval(typewriterTimer);
        dialogueComplete = true;
        dialogueContinue.style.visibility = "visible";
      }
    }, TYPEWRITER_SPEED);
  }

  function advanceDialogue() {
    if (!dialogueComplete) {
      clearInterval(typewriterTimer);
      dialogueText.textContent = typewriterText;
      dialogueComplete = true;
      dialogueContinue.style.visibility = "visible";
      return;
    }
    dialogueIndex++;
    showDialogueLine();
  }

  function closeDialogue() {
    clearInterval(typewriterTimer);
    dialogueBox.classList.remove("visible");
    setTimeout(() => dialogueBox.classList.add("hidden"), 300);
    gameState = "playing";
    if (onDialogueEnd) {
      const cb = onDialogueEnd;
      onDialogueEnd = null;
      setTimeout(cb, 400);
    }
  }

  function skipDialogue() {
    if (gameState !== "dialogue") return;
    clearInterval(typewriterTimer);
    dialogueQueue = [];
    dialogueIndex = 0;
    closeDialogue();
  }

  // Skip button event listeners
  if (dialogueSkip) {
    dialogueSkip.addEventListener("click", (e) => {
      e.stopPropagation();
      skipDialogue();
    });
    dialogueSkip.addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      skipDialogue();
    }, { passive: false });
  }

  // -------------------------------------------------------------------------
  // Memory Toast
  // -------------------------------------------------------------------------
  function showMemoryToast(text) {
    toastText.textContent = text;
    memoryToast.classList.remove("hidden");
    memoryToast.classList.add("visible");
    setTimeout(() => {
      memoryToast.classList.remove("visible");
      setTimeout(() => memoryToast.classList.add("hidden"), 400);
    }, 3500);
  }

  // -------------------------------------------------------------------------
  // Particles
  // -------------------------------------------------------------------------
  function initParticles() {
    particles = [];
    if (!level.particles) return;
    for (let i = 0; i < level.particles.density; i++) {
      particles.push(createParticle(level.particles));
    }
  }

  function createParticle(cfg) {
    return {
      x: Math.random() * level.width * TILE,
      y: Math.random() * level.height * TILE,
      size: 1 + Math.random() * 2.5,
      speedX: (Math.random() - 0.5) * 0.2,
      speedY: -0.1 - Math.random() * 0.3,
      alpha: 0.05 + Math.random() * 0.15,
      life: 300 + Math.random() * 500,
    };
  }

  function updateParticles() {
    if (!level.particles) return;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.speedX;
      p.y += p.speedY;
      p.life--;
      if (p.life <= 0 || p.y < -20) {
        particles[i] = createParticle(level.particles);
        particles[i].y = level.height * TILE + 10;
      }
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const sx = p.x - camera.x;
      const sy = p.y - camera.y;
      if (sx < -10 || sx > getViewWidth() + 10 || sy < -10 || sy > getViewHeight() + 10) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // -------------------------------------------------------------------------
  // Decoration Rendering — Alley-specific
  // -------------------------------------------------------------------------
  function drawDecoration(deco) {
    const dx = deco.x * TILE - camera.x;
    const dy = deco.y * TILE - camera.y;

    ctx.save();

    switch (deco.type) {
      case "lamp": {
        let tH = TILE * (deco.scale || 15); // Use scale for height, default 15
        let tW = tH * 0.16; // approximate fallback ratio
        // Use the new lamp.png asset
        const img = sprites["lamp"];
        if (img) {
          // Adjust position so it sits grounded at deco.y
          tW = tH * (img.width / img.height);
          ctx.drawImage(img, dx - tW / 2 + TILE / 2, dy - tH + TILE, tW, tH);
        } else {
          // Fallback procedurally generated lamp
          ctx.fillStyle = "#222";
          ctx.fillRect(dx + 12, dy - tH + TILE, 8, tH); // pole
          ctx.fillStyle = "#111";
          ctx.fillRect(dx + 6, dy - tH + TILE - 10, 20, 10); // cap
          ctx.fillStyle = "#fff";
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(dx + 16, dy - tH + TILE, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        
        // Light cone
        const glowPulse = Math.sin(Date.now() * 0.002) * 0.02 + 0.08;
        const gradient = ctx.createRadialGradient(dx + tW/2, dy - tH + 20, 5, dx + tW/2, dy + TILE, TILE * 3);
        gradient.addColorStop(0, `rgba(255,255,255,${glowPulse + 0.1})`);
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(dx - 10, dy - tH + 20, TILE * 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "trashbin": {
        // Use the new trashbin.png asset
        const img = sprites["trashbin"];
        if (img) {
          const targetW = TILE * (deco.scale || 8); // Use scale for width, default 8
          const targetH = targetW * (img.height / img.width);
          ctx.drawImage(img, dx, dy - targetH + TILE, targetW, targetH);
        }
        break;
      }

      case "dumpster": {
        // Large dumpster body
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(dx, dy - TILE * 2, TILE * 3, TILE * 3);
        // Lid
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(dx - 3, dy - TILE * 2 - 5, TILE * 3 + 6, 8);
        // Side details
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx + TILE * 1.5, dy - TILE * 2 + 4);
        ctx.lineTo(dx + TILE * 1.5, dy + TILE - 4);
        ctx.stroke();
        break;
      }

      case "box_stack": {
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.fillRect(dx, dy - TILE * 0.5, TILE * 1.5, TILE * 1.5);
        ctx.fillStyle = "rgba(255,255,255,0.09)";
        ctx.fillRect(dx + 6, dy - TILE * 1.5, TILE, TILE * 1.2);
        break;
      }

      case "trash": {
        ctx.fillStyle = "rgba(255,255,255,0.04)";
        ctx.fillRect(dx, dy + 4, 14, 10);
        ctx.fillRect(dx + 18, dy + 6, 8, 8);
        ctx.fillRect(dx + 10, dy + 8, 6, 6);
        break;
      }

      case "puddle": {
        const puddleGlow = Math.sin(Date.now() * 0.001 + deco.x) * 0.01 + 0.03;
        ctx.fillStyle = `rgba(255,255,255,${puddleGlow})`;
        ctx.beginPath();
        ctx.ellipse(dx + 20, dy + 10, 24, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "papers": {
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.save();
        ctx.translate(dx + 8, dy + 6);
        ctx.rotate(0.2 + deco.x * 0.1);
        ctx.fillRect(0, 0, 14, 10);
        ctx.restore();
        ctx.save();
        ctx.translate(dx + 20, dy + 8);
        ctx.rotate(-0.3 + deco.x * 0.05);
        ctx.fillRect(0, 0, 12, 8);
        ctx.restore();
        break;
      }

      case "walltexture": {
        // Seeded pseudo-random for consistent static sketchy look per brick
        function seededRand(seed) {
          let s = seed % 2147483647;
          if (s <= 0) s += 2147483646;
          s = (s * 16807) % 2147483647;
          return (s - 1) / 2147483646;
        }
        function brickRand(col, row, idx) {
          return seededRand(col * 7919 + row * 6271 + idx * 1031 + 9973);
        }

        const brickW = TILE * 2.5;
        const brickH = TILE * 1.2;
        const floorY = (level.minDepth || 8) * TILE - camera.y;
        
        ctx.save();

        // 1. Draw Wobbly Bricks
        const startCol = Math.floor(camera.x / brickW) - 1;
        const endCol = Math.ceil((camera.x + getViewWidth()) / brickW) + 1;
        const wallTop = -TILE * 10;
        const startRow = Math.floor((camera.y + wallTop) / brickH) - 1;
        const endRow = Math.ceil(((level.minDepth || 8) * TILE) / brickH) + 1;

        for (let row = startRow; row <= endRow; row++) {
          const rowOffset = (Math.abs(row) % 2 === 1) ? brickW * 0.5 : 0;
          for (let col = startCol; col <= endCol; col++) {
            const worldX = col * brickW + rowOffset;
            const worldY = row * brickH;
            const sx = worldX - camera.x;
            const sy = worldY - camera.y;

            if (sy >= floorY) continue;
            let drawH = brickH;
            if (sy + brickH > floorY) drawH = floorY - sy;
            if (drawH <= 0) continue;

            const r1 = brickRand(col, row, 0); const r2 = brickRand(col, row, 1);
            const r3 = brickRand(col, row, 2); const r4 = brickRand(col, row, 3);
            const r5 = brickRand(col, row, 4);

            ctx.save();
            ctx.beginPath();
            ctx.rect(sx - 1, sy - 1, brickW + 2, drawH + 2);
            ctx.clip();

            const shade = 0.02 + r1 * 0.02;
            ctx.fillStyle = `rgba(0,0,0,${shade})`;
            ctx.fillRect(sx, sy, brickW, brickH);

            ctx.strokeStyle = `rgba(0,0,0,${0.25 + r2 * 0.05})`;
            ctx.lineWidth = 0.9 + r3 * 0.2;
            ctx.beginPath();
            const wobT1 = (r1 - 0.5) * 1; const wobT2 = (r2 - 0.5) * 1;
            ctx.moveTo(sx + (r4 - 0.5) * 1, sy + wobT1);
            ctx.lineTo(sx + brickW * 0.3, sy + wobT2);
            ctx.lineTo(sx + brickW * 0.7, sy + wobT1 * 0.5);
            ctx.lineTo(sx + brickW + (r5 - 0.5) * 1, sy + wobT2 * 0.5);
            ctx.lineTo(sx + brickW + (r3 - 0.5) * 0.8, sy + brickH + (r1 - 0.5) * 1);
            ctx.lineTo(sx + brickW * 0.6, sy + brickH + (r4 - 0.5) * 1);
            ctx.lineTo(sx + brickW * 0.3, sy + brickH + (r2 - 0.5) * 0.8);
            ctx.lineTo(sx + (r5 - 0.5) * 1, sy + brickH + (r3 - 0.5) * 1);
            ctx.closePath();
            ctx.stroke();

            ctx.strokeStyle = `rgba(0,0,0,${0.08 + r4 * 0.03})`;
            ctx.lineWidth = 0.7 + r5 * 0.2;
            ctx.beginPath();
            for (let t = 0; t < 3; t++) {
              const rt1 = brickRand(col, row, 5 + t * 2);
              const rt2 = brickRand(col, row, 6 + t * 2);
              const ly = sy + brickH * (0.2 + rt1 * 0.6);
              const lxStart = sx + brickW * 0.08 + rt2 * brickW * 0.1;
              const lxEnd = sx + brickW * (0.6 + rt1 * 0.35);
              ctx.moveTo(lxStart, ly + (rt2 - 0.5) * 1);
              ctx.lineTo(lxEnd, ly + (rt1 - 0.5) * 1);
            }
            ctx.stroke();

            ctx.fillStyle = `rgba(0,0,0,${0.1 + r3 * 0.2})`;
            for (let g = 0; g < 6; g++) {
              const gx = sx + brickRand(col, row, 10 + g) * brickW;
              const gy = sy + brickRand(col, row, 20 + g) * brickH;
              ctx.fillRect(gx, gy, 1.5 + r4 * 1.5, 1.5 + r5 * 1.5);
            }
            ctx.restore();
          }
        }

        // 2. Add full-wall sketchy horizontal flickering lines on top of bricks
        const wallW = level.width * TILE;
        const wallH = (level.minDepth || 8) * TILE + 600; 
        ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for(let i=0; i<120; i++) {
            let ly = floorY - Math.random() * wallH;
            let lx = -camera.x + Math.random() * wallW;
            let lw = 20 + Math.random() * 80;
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + lw, ly + (Math.random()-0.5)*1);
        }
        ctx.stroke();

        // 3. Add vertical vignette shadow specifically for the wall area
        if (floorY > 0) {
            const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
            wallGrad.addColorStop(0, "rgba(0,0,0,0.85)"); // Fade to dark at the top
            wallGrad.addColorStop(0.2, "rgba(0,0,0,0.1)");
            wallGrad.addColorStop(0.7, "rgba(0,0,0,0.0)");
            wallGrad.addColorStop(1, "rgba(0,0,0,0.5)");  // Ambient shadow near the floor
            ctx.fillStyle = wallGrad;
            ctx.fillRect(0, 0, getViewWidth(), floorY);
        }

        // 4. Hand-drawn dividing line between wall and floor
        ctx.strokeStyle = "rgba(0,0,0,0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let lx = 0; lx < getViewWidth(); lx += 8) {
          const wobble = (Math.random() - 0.5) * 2;
          if (lx === 0) ctx.moveTo(lx, floorY + wobble);
          else ctx.lineTo(lx, floorY + wobble);
        }
        ctx.stroke();
        
        ctx.restore();
        break;
      }

      case "graffiti1":
      case "graffiti2":
      case "graffiti3": {
        const grafImg = sprites[deco.type];
        if (grafImg) {
          const tH = TILE * (deco.scale || 5);
          const tW = tH * (grafImg.width / grafImg.height);
          ctx.globalAlpha = deco.alpha || 0.85;
          ctx.drawImage(grafImg, dx, dy, tW, tH);
        }
        break;
      }

      case "rock": {
        const rockImg = sprites["rock"];
        if (rockImg) {
          const tH = TILE * (deco.scale || 3);
          const tW = tH * (rockImg.width / rockImg.height);
          ctx.drawImage(rockImg, dx, dy - tH + TILE, tW, tH);
        }
        break;
      }

      case "trash_pile":
      case "trashbags":
      case "boxes": {
        const img = sprites[deco.type];
        if (img) {
          const tH = TILE * (deco.scale || 3);
          const tW = tH * (img.width / img.height);
          ctx.drawImage(img, dx, dy - tH + TILE, tW, tH);
        }
        break;
      }

      case "window_deco":
      case "posters":
      case "posters2":
      case "love": {
        const img = sprites[deco.type];
        if (img) {
          const tH = TILE * (deco.scale || 4);
          const tW = tH * (img.width / img.height);
          ctx.globalAlpha = deco.alpha !== undefined ? deco.alpha : 1;
          ctx.drawImage(img, dx, dy, tW, tH);
        }
        break;
      }

      case "wall_left": {
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(dx, dy, TILE / 2, level.height * TILE);
        break;
      }
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Quest Items Rendering
  // -------------------------------------------------------------------------
  function drawQuestItem(item) {
    const ix = item.worldX - camera.x;
    const iy = item.worldY - camera.y;
    const bob = Math.sin(Date.now() * 0.003 + item.bobOffset) * 3;
    const glow = Math.sin(Date.now() * 0.004) * 0.15 + 0.35;

    ctx.save();

    // Glow circle
    ctx.fillStyle = `rgba(255,255,255,${glow * 0.25})`;
    ctx.beginPath();
    ctx.arc(ix + TILE / 2, iy + bob + TILE / 2 - 10, 24, 0, Math.PI * 2);
    ctx.fill();

    // Use id.png sprite if loaded
    const idImg = sprites["id_card"];
    if (idImg) {
      const targetH = TILE * (item.scale || 3); // Use scale instead of fixed 3
      const targetW = targetH * (idImg.width / idImg.height);
      ctx.globalAlpha = glow + 0.3;
      ctx.drawImage(idImg, ix - targetW / 2 + TILE / 2, iy + bob - targetH + TILE, targetW, targetH);
    } else {
      // Fallback: procedural ID Card shape
      ctx.fillStyle = `rgba(255,255,255,${glow})`;
      ctx.fillRect(ix + 4, iy + bob + 4 - 10, TILE - 8, TILE * 0.7);
      ctx.strokeStyle = `rgba(255,255,255,${glow + 0.1})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(ix + 4, iy + bob + 4 - 10, TILE - 8, TILE * 0.7);

      // Text "ID" on card
      ctx.font = "bold 9px 'Press Start 2P'";
      ctx.fillStyle = `rgba(0,0,0,${glow + 0.2})`;
      ctx.textAlign = "center";
      ctx.fillText("ID", ix + TILE / 2, iy + bob + 18 - 10);
    }

    // Label
    ctx.font = "12px VT323";
    ctx.fillStyle = `rgba(255,255,255,${glow})`;
    ctx.textAlign = "center";
    ctx.fillText("???", ix + TILE / 2, iy + bob - 8 - 10);

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Main Render
  // -------------------------------------------------------------------------
  function render() {
    const zoom = getViewportScale();
    const viewW = getViewWidth();
    const viewH = getViewHeight();

    // Use CSS pixels, but apply the user viewport scaling 
    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight || ctx._currentZoom !== zoom) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
      ctx._currentZoom = zoom;
    }
    if (!level) return;

    ctx.fillStyle = level.bgColor || "#000";
    ctx.fillRect(0, 0, viewW, viewH);

    if (level.decorations) {
      for (const deco of level.decorations) {
        if (deco.type === "walltexture") {
           drawDecoration(deco);
        }
      }
    }

    drawPlatforms();

    const drawables = [];

    if (level.decorations) {
      for (const deco of level.decorations) {
        if (deco.type === "walltexture") {
          continue;
        }
        drawables.push({
          y: deco.y * TILE,
          draw: () => drawDecoration(deco)
        });
      }
    }
    
    for (const item of questItems) {
      if (!item.collected && questPhase >= 5) {
        drawables.push({
          y: item.worldY,
          draw: () => drawQuestItem(item)
        });
      }
    }

    for (const npc of activeNPCs) {
      drawables.push({
        y: npc.worldY,
        draw: () => drawNPC(npc)
      });
    }

    drawables.push({
      y: player.y,
      draw: () => drawPlayer()
    });

    // Depth sort based on Y
    drawables.sort((a, b) => a.y - b.y);

    for (const d of drawables) {
      d.draw();
    }

    drawParticles();

    // Debug: draw hitboxes for all elements
    if (SHOW_HITBOXES) {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 255, 0, 0.8)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.font = "10px monospace";
      ctx.fillStyle = "rgba(0, 255, 0, 0.6)";

      // Decoration hitboxes
      if (level.decorations) {
        for (const deco of level.decorations) {
          if (!deco.hitbox) continue;
          const hb = deco.hitbox;
          let hx = (deco.x + (hb.ox || 0)) * TILE - camera.x;
          let hy = (deco.y + (hb.oy || 0)) * TILE - camera.y;
          let hw = (hb.w || 2) * TILE;
          let hh = (hb.h || 2) * TILE;

          // Support negative h (extends upward from anchor)
          if (hh < 0) { hy = hy + hh; hh = -hh; }
          if (hw < 0) { hx = hx + hw; hw = -hw; }

          ctx.strokeStyle = "rgba(0, 255, 0, 0.8)";
          ctx.strokeRect(hx, hy, hw, hh);
          ctx.fillStyle = "rgba(0, 255, 0, 0.6)";
          ctx.fillText(`${deco.type}`, hx + 2, hy - 4);
        }
      }

      // NPC hitboxes
      for (const npc of activeNPCs) {
        ctx.strokeStyle = "rgba(255, 255, 0, 0.8)";
        const nx = npc.worldX - camera.x;
        const ny = npc.worldY - camera.y;
        ctx.strokeRect(nx, ny, player.w, player.d);
        ctx.fillStyle = "rgba(255, 255, 0, 0.6)";
        ctx.fillText(`NPC: ${npc.id}`, nx + 2, ny - 4);
      }

      // Quest item hitboxes
      for (const item of questItems) {
        if (item.collected) continue;
        ctx.strokeStyle = "rgba(255, 100, 255, 0.8)";
        const qx = item.worldX - camera.x;
        const qy = item.worldY - camera.y;
        ctx.strokeRect(qx, qy, TILE, TILE);
        ctx.fillStyle = "rgba(255, 100, 255, 0.6)";
        ctx.fillText(`Quest: ${item.id}`, qx + 2, qy - 4);
      }

      // Player hitbox (accounts for jump height)
      ctx.strokeStyle = "rgba(0, 150, 255, 0.8)";
      const pDrawY = player.y - player.z - camera.y;
      ctx.strokeRect(player.x - camera.x, pDrawY, player.w, player.d);
      ctx.fillStyle = "rgba(0, 150, 255, 0.6)";
      ctx.fillText("Player", player.x - camera.x + 2, pDrawY - 4);

      ctx.restore();
    }

    drawFog();
    drawQuestOverlay();
  }

  function drawFog() {
    if (!level.fog) return;

    const px = player.x + player.w / 2 - camera.x;
    const py = player.y - player.z + player.h / 2 - camera.y;

    const f = level.fog;
    const grad = ctx.createRadialGradient(px, py, f.innerRadius, px, py, f.outerRadius);
    grad.addColorStop(0, `rgba(${f.r},${f.g},${f.b},0)`);
    grad.addColorStop(0.5, `rgba(${f.r},${f.g},${f.b},${f.maxOpacity * 0.5})`);
    grad.addColorStop(1, `rgba(${f.r},${f.g},${f.b},${f.maxOpacity})`);

    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, getViewWidth(), getViewHeight());
    ctx.restore();
  }

  function drawPlatforms() {
    // Draw sketch floor logic so floor doesn't look empty
    const floorY = (level.minDepth || 8) * TILE - camera.y;
    const floorW = level.width * TILE;
    const floorH = ((level.maxDepth || 14) - (level.minDepth || 8) + 1) * TILE;

    ctx.save();
    // A faint gritty ground fill
    ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
    ctx.fillRect(-camera.x, floorY, floorW, floorH + TILE * 3);
    
    // Add sketchy horizontal lines to the floor
    ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for(let i=0; i<30; i++) {
        let ly = floorY + Math.random() * (floorH + TILE*2);
        let lx = -camera.x + Math.random() * floorW;
        let lw = 20 + Math.random() * 60;
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + lw, ly + (Math.random()-0.5)*1); // Reduced from *2 to *1
    }
    ctx.stroke();
    ctx.restore();

    if (!level.platforms) return;
    for (const plat of level.platforms) {
      if (plat.z > 0) continue; // Only draw flat ground marks here
      const px = plat.x * TILE - camera.x;
      const py = plat.y * TILE - camera.y;
      const pw = plat.w * TILE;
      const pd = plat.d * TILE;

      ctx.fillStyle = "rgba(0,0,0,0.1)";
      ctx.fillRect(px, py, pw, pd);
    }
  }

  function drawPlayer() {
    const spriteKey = player.isMoving || !player.onGround ? "player_jump" : "player_idle";
    const sx = player.x - camera.x;
    const sy = player.y - player.z - camera.y; // Account for jump height (Z)
    drawSprite(spriteKey, player.frameIndex, sx, sy - player.h/2, PLAYER_SCALE, player.facing === -1);
  }

  function drawNPC(npc) {
    const key = NPC_SPRITE_MAP[npc.id] + "_idle";
    const sx = npc.worldX - camera.x;
    const sy = npc.worldY - camera.y;

    // Show interaction indicator
    if (questPhase >= 1 && npc.currentPhaseIndex < npc.questPhases.length) {
      const glow = Math.sin(Date.now() * 0.003) * 0.06 + 0.12;
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${glow})`;
      ctx.beginPath();
      ctx.arc(sx + player.w / 2, sy - 10, player.w * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Question mark or exclamation
      ctx.save();
      ctx.font = "16px 'Press Start 2P'";
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.textAlign = "center";
      const bobMark = Math.sin(Date.now() * 0.004) * 3;
      ctx.fillText(questPhase === 1 ? "?" : "!", sx + player.w / 2, sy - 34 + bobMark);
      ctx.restore();
    }

    // Done indicator
    if (questPhase >= 5 && npc.currentPhaseIndex >= npc.questPhases.length) {
      ctx.save();
      ctx.font = "12px VT323";
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.textAlign = "center";
      ctx.fillText("→ go right", sx + player.w / 2, sy - 30);
      ctx.restore();
    }

    npc.frameTick++;
    if (npc.frameTick >= 10) {
      npc.frameTick = 0;
      npc.frameIndex++;
    }

    drawSprite(key, npc.frameIndex, sx, sy - player.h/2, NPC_SCALE, false);
  }

  function drawQuestOverlay() {
    // Subtle directional arrow when quest says "go right"
    if (questPhase === 5) {
      const arrowX = getViewWidth() - 60;
      const arrowY = getViewHeight() / 2;
      const arrowBob = Math.sin(Date.now() * 0.004) * 8;
      const arrowAlpha = Math.sin(Date.now() * 0.003) * 0.15 + 0.3;

      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${arrowAlpha})`;
      ctx.font = "28px VT323";
      ctx.textAlign = "center";
      ctx.fillText("→", arrowX + arrowBob, arrowY);
      ctx.font = "14px VT323";
      ctx.fillText("explore", arrowX, arrowY + 20);
      ctx.restore();
    }
  }

  // -------------------------------------------------------------------------
  // Game Loop
  // -------------------------------------------------------------------------
  let lastTime = 0;

  function gameLoop(time) {
    const dt = Math.min((time - lastTime) / 16.67, 3);
    lastTime = time;

    if (gameState === "playing" || gameState === "dialogue") {
      updatePlayer(dt);
      updateCamera();
      updateParticles();
      render();
    }

    requestAnimationFrame(gameLoop);
  }

  // -------------------------------------------------------------------------
  // Input — Keyboard
  // -------------------------------------------------------------------------
  document.addEventListener("keydown", (e) => {
    keys[e.code] = true;

    if (e.code === "KeyE") {
      handleInteract();
    }

    if (e.code === "KeyJ") {
      handleJournal();
    }

    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
  });

  document.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // -------------------------------------------------------------------------
  // Shared Input Handlers
  // -------------------------------------------------------------------------
  function handleInteract() {
    if (gameState === "playing") {
      if (nearbyNPC) {
        advanceQuestNPC(nearbyNPC);
      } else if (nearbyQuestItem) {
        pickUpQuestItem(nearbyQuestItem);
      }
    } else if (gameState === "dialogue") {
      advanceDialogue();
    }
  }

  function handleJournal() {
    if (gameState === "playing") {
      journalPanel.classList.remove("hidden");
      journalPanel.classList.add("visible");
      gameState = "journal";
    } else if (gameState === "journal") {
      journalPanel.classList.remove("visible");
      setTimeout(() => journalPanel.classList.add("hidden"), 400);
      gameState = "playing";
    }
  }

  // -------------------------------------------------------------------------
  // Input — Touch Controls (Mobile/Tablet)
  // -------------------------------------------------------------------------
  const mobileControls = document.getElementById("mobile-controls");

  function setupTouchControls() {
    if (!mobileControls) return;

    // D-Pad buttons
    const dpadMap = {
      'dpad-up': 'up',
      'dpad-down': 'down',
      'dpad-left': 'left',
      'dpad-right': 'right',
    };

    Object.entries(dpadMap).forEach(([btnId, dir]) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;

      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        touchKeys[dir] = true;
        btn.classList.add('pressed');
      }, { passive: false });

      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        touchKeys[dir] = false;
        btn.classList.remove('pressed');
      }, { passive: false });

      btn.addEventListener('touchcancel', (e) => {
        touchKeys[dir] = false;
        btn.classList.remove('pressed');
      });
    });

    // Jump button
    const jumpBtn = document.getElementById('btn-jump');
    if (jumpBtn) {
      jumpBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        touchKeys['jump'] = true;
        jumpBtn.classList.add('pressed');
      }, { passive: false });

      jumpBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        touchKeys['jump'] = false;
        jumpBtn.classList.remove('pressed');
      }, { passive: false });

      jumpBtn.addEventListener('touchcancel', () => {
        touchKeys['jump'] = false;
        jumpBtn.classList.remove('pressed');
      });
    }

    // Interact button
    const interactBtn = document.getElementById('btn-interact');
    if (interactBtn) {
      interactBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        interactBtn.classList.add('pressed');
        handleInteract();
      }, { passive: false });

      interactBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        interactBtn.classList.remove('pressed');
      }, { passive: false });
    }

    // Journal button
    const journalBtn = document.getElementById('btn-journal');
    if (journalBtn) {
      journalBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        journalBtn.classList.add('pressed');
        handleJournal();
      }, { passive: false });

      journalBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        journalBtn.classList.remove('pressed');
      }, { passive: false });
    }

    // Tap dialogue box to advance
    dialogueBox.addEventListener('touchstart', (e) => {
      if (gameState === "dialogue") {
        e.preventDefault();
        e.stopPropagation();
        advanceDialogue();
      }
    }, { passive: false });

    // Tap journal close area
    const journalCloseEl = document.querySelector('.journal-close');
    if (journalCloseEl) {
      journalCloseEl.addEventListener('touchstart', (e) => {
        if (gameState === "journal") {
          e.preventDefault();
          handleJournal();
        }
      }, { passive: false });
    }

    // Prevent default touch behavior on the whole game canvas
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }

  function showMobileControls() {
    if (mobileControls) {
      mobileControls.classList.remove('hidden');
      mobileControls.classList.add('visible');
    }
  }

  function hideMobileControls() {
    if (mobileControls) {
      mobileControls.classList.remove('visible');
      mobileControls.classList.add('hidden');
    }
  }

  // -------------------------------------------------------------------------
  // Prevent Browser Zooming
  // -------------------------------------------------------------------------
  document.addEventListener('wheel', (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && (e.key === '=' || e.key === '-' || e.key === '0')) {
      e.preventDefault();
    }
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('gesturechange', (e) => e.preventDefault());
  document.addEventListener('gestureend', (e) => e.preventDefault());

  // -------------------------------------------------------------------------
  // Init
  // -------------------------------------------------------------------------
  async function init() {
    // Setup touch controls if on touch device
    if (isTouchDevice) {
      setupTouchControls();
    }

    await loadSprites();
    loadingScreen.classList.add("fade-out");
    setTimeout(() => {
      loadingScreen.classList.add("hidden");
      titleScreen.classList.remove("hidden");
      gameState = "title";
    }, 800);
  }

  btnStart.addEventListener("click", () => {
    titleScreen.classList.add("fade-out");
    setTimeout(() => {
      titleScreen.classList.add("hidden");
      hud.classList.add("visible");
      gameState = "playing";
      loadRoom(0);
      requestAnimationFrame(gameLoop);
      startQuest();

      // Show mobile controls on touch devices
      if (isTouchDevice) {
        showMobileControls();
      }
    }, 600);
  });

  btnRestart.addEventListener("click", () => {
    gameComplete.classList.remove("visible");
    setTimeout(() => {
      gameComplete.classList.add("hidden");
      questPhase = 0;
      collectedMemories.length = 0;
      gameState = "playing";
      loadRoom(0);
      startQuest();

      // Show mobile controls on touch devices
      if (isTouchDevice) {
        showMobileControls();
      }
    }, 500);
  });

  window.addEventListener("resize", () => {
    // Canvas resizing is handled in render() via DPI-aware logic
    if (level) clampCamera();
    devicePixelRatio = window.devicePixelRatio || 1;
  });

  // Prevent pull-to-refresh and bouncing on iOS
  document.addEventListener('touchmove', (e) => {
    if (e.target.closest('#journal-panel') || e.target.closest('.complete-memories')) return;
    e.preventDefault();
  }, { passive: false });

  // Handle visibility change (pause touch inputs)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // Clear all keys when tab loses focus
      Object.keys(keys).forEach(k => keys[k] = false);
      Object.keys(touchKeys).forEach(k => touchKeys[k] = false);
      // Remove pressed state from all buttons
      document.querySelectorAll('.pressed').forEach(el => el.classList.remove('pressed'));
    }
  });

  init();
})();
