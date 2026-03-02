// =============================================================================
// LEVELS.JS — Story-driven stage data for Whiskers of Identity
// =============================================================================

const TILE = 32;

// ---------------------------------------------------------------------------
// Quest phases for Stage 1
// Phase 0: Wake up confused — opening monologue plays automatically
// Phase 1: Walk around, see the NPC cat nearby — "Press E to talk"
// Phase 2: First conversation — NPC is shocked a human turned into a cat
// Phase 3: Second conversation — NPC is amazed you can understand cat language
// Phase 4: Third conversation — You explain where you came from, NPC points right
// Phase 5: Explore right to find the ID on the ground
// Phase 6: Pick up ID — confirmation dialogue
// ---------------------------------------------------------------------------

const QUEST_DIALOGUES = {
  // Phase 0: Inner monologue (auto-plays on start)
  wakeUp: [
    { speaker: "You", text: "..." },
    { speaker: "You", text: "What... what happened to me?" },
    { speaker: "You", text: "Why am I so low to the ground? And why is everything so... big?" },
    { speaker: "You", text: "Wait... are those... paws?!" },
    { speaker: "You", text: "I HAVE PAWS. I HAVE A TAIL." },
    { speaker: "You", text: "I'm... I'm a cat?! HOW AM I A CAT?!" },
    { speaker: "You", text: "Okay... okay, breathe. Where am I? This looks like some alley..." },
    { speaker: "You", text: "There's a garbage bin, a street light... and I have no idea how I got here." },
    { speaker: "You", text: "Wait — is that another cat over there?" },
  ],

  // Phase 2: First talk — NPC shocked
  npcShocked: [
    { speaker: "Alley Cat", text: "Don't come any closer! I saw what you did... or what happened to you!" },
    { speaker: "Alley Cat", text: "I was hiding behind this rock... and I watched it happen." },
    { speaker: "Alley Cat", text: "You... you were a HUMAN. A real, two-legged human!" },
    { speaker: "Alley Cat", text: "And then suddenly... POOF. You're a cat." },
    { speaker: "Alley Cat", text: "I've heard stories about shape-shifting, but I've never actually SEEN it!" },
    { speaker: "Alley Cat", text: "You don't smell like a cat. And you definitely don't walk like one either." },
  ],

  // Phase 3: Second talk — amazed you understand cat language
  npcAmazed: [
    { speaker: "You", text: "You can understand me??" },
    { speaker: "Alley Cat", text: "...YOU can understand ME?!" },
    { speaker: "Alley Cat", text: "WHAT. Humans can't understand cat language!" },
    { speaker: "Alley Cat", text: "But you're... you're not really a human anymore, are you?" },
    { speaker: "Alley Cat", text: "This is WILD. I gotta tell the others about this." },
    { speaker: "You", text: "Wait, please! I need help. I don't know what happened to me." },
    { speaker: "Alley Cat", text: "Okay okay, calm down, new cat. Let me look at you." },
    { speaker: "Alley Cat", text: "Hmm. Black fur, kinda scrawny... yep, definitely a fresh transformation." },
  ],

  // Phase 4: Third talk — explains background, NPC points direction
  npcDirections: [
    { speaker: "Alley Cat", text: "So... do you remember anything? Where you came from?" },
    { speaker: "You", text: "I... I think I was somewhere nearby. Maybe I live around here?" },
    { speaker: "You", text: "Pasay City... the name feels so familiar. Like it's on the tip of my tongue." },
    { speaker: "You", text: "But I can't remember my name, my face, anything..." },
    { speaker: "Alley Cat", text: "Hmm. A lost identity, huh? That happens with transformations." },
    { speaker: "Alley Cat", text: "Tell you what — I saw some stuff scattered on the ground further down this alley." },
    { speaker: "Alley Cat", text: "Like human things. Cards, papers. Maybe something there belongs to you?" },
    { speaker: "Alley Cat", text: "Head to the RIGHT. Past the dumpsters. You'll find it." },
    { speaker: "Alley Cat", text: "Good luck, new cat. And hey... welcome to the other side." },
  ],

  // Phase 6: Pick up ID
  foundID: [
    { speaker: "You", text: "Wait... what's this on the ground?" },
    { speaker: "You", text: "It's an ID card! It looks like... a school ID?" },
    { speaker: "You", text: "\"Lance Art P. Fortaleza\"" },
    { speaker: "You", text: "\"Asia Pacific College — Bachelor of Science in Information Technology\"" },
    { speaker: "You", text: "That's... that's MY face on this card." },
    { speaker: "You", text: "My name is Lance. I'm a college student." },
    { speaker: "You", text: "I'm an IT student at APC in Makati... and I live in Pasay City!" },
    { speaker: "You", text: "I REMEMBER. This is who I am!" },
    { speaker: "You", text: "But... if this is my ID, then how did I end up as a cat?" },
    { speaker: "You", text: "And more importantly... how do I change back?" },
    { speaker: "You", text: "I need to find more clues. There has to be something else out here..." },
  ],
};

// ---------------------------------------------------------------------------
// Stage 1: The Alley
// ---------------------------------------------------------------------------
const LEVELS = [
  {
    name: "The Alley",
    subtitle: "Something is very wrong...",
    width: 60,
    lockedWidth: 42, // Locked here until phase 5
    height: 16,
    minDepth: 11,
    maxDepth: 14.5,
    playerSpawn: { x: 8, y: 13 },
    bgColor: "#dcdcdc",


    decorations: [
      // Background Wall Texture (drawn first, ignores y sorting if handled properly)
      { type: "walltexture", x: 0, y: 10 },

      // Wall decorations — graffiti & windows (no hitboxes, on the wall)
      { type: "graffiti3", x: 3, y: -3, scale: 8, alpha: 0.7 },
      { type: "window_deco", x: 25, y: 1, scale: 9 },
      { type: "graffiti1", x: 35, y: -2, scale: 10, alpha: 0.65 },
      { type: "window_deco", x: 48, y: 1, scale: 9 },
      { type: "graffiti2", x: 10, y: 5, scale: 5, alpha: 0.7 },

      // Single large focal elements
      // hitbox: { ox, oy, w, h } — offset and size in tile units
      { type: "lamp", x: 24, y: 11, scale: 15, hitbox: { ox: 0, oy: 1, w: 1, h: -15 } },
      { type: "trashbin", x: 40, y: 11, scale: 8, hitbox: { ox: 0, oy: 0, w: 7.5, h: -6.2 } },

      // Ground decorations
      { type: "rock", x: 28, y: 12, scale: 5, hitbox: { ox: 0, oy: 0, w: 3, h: -4 } },
      { type: "trash_pile", x: 25, y: 20, scale: 6 },
      { type: "trashbags", x: 36, y: 11, scale: 6, hitbox: { ox: 0, oy: 1, w: 4, h: -2 } },
      { type: "boxes", x: -5, y: 25, scale: 15, hitbox: { ox: 2, oy: 3, w: 8, h: 4 } },
      { type: "boxes", x: -3, y: 13, scale: 10, hitbox: { ox: 1, oy: 0, w: 7.5, h: -7 } },
      
      // Wall details (no hitboxes, on the wall)
      { type: "posters", x: 18, y: 4, scale: 4, alpha: 0.8 },
      { type: "posters2", x: 50, y: 6, scale: 3.5, alpha: 0.9 },
      { type: "love", x: 30, y: 5, scale: 4, alpha: 0.7 },
    ],

    npcs: [
      {
        id: "alley_cat",
        cat: "White",
        sprite: "IdleCatttt.png",
        jumpSprite: "JumpCattttt.png",
        x: 31,
        y: 10,
        dialogue: null, // managed by quest system
        questPhases: ["npcShocked", "npcAmazed", "npcDirections"],
      },
    ],

    // The ID collectible — special quest item
    questItems: [
      {
        id: "student_id",
        x: 55,
        y: 15,
        type: "id_card",
        scale: 2,
        glowColor: "rgba(255,255,255,0.4)",
        label: "???",
        dialogue: "foundID",
      },
    ],

    collectibles: [],
    portals: [],

    particles: { type: "mist", density: 20, color: "rgba(255,255,255,0.06)" },
    fog: { innerRadius: 500, outerRadius: 1000, r: 0, g: 0, b: 0, maxOpacity: 0.96 },
  },
];
