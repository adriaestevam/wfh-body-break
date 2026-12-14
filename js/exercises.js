/**
 * exercises.js — the exercise library: name, category, cues and the keyframes
 * that figure.js animates. Pose format and angle convention: see figure.js header.
 *
 * Exercise fields:
 *   id, name, cat ('mobility'|'strength'|'core'|'cardio'|'stretch'),
 *   cues: string[]   short how-to lines shown in the player and library
 *   pace: number     seconds per rep, only used to estimate session length
 *   view: 'side'|'front', props: [{type:'chair'|'wall'|'mat', ...}]
 *   base: pose merged into every frame, frames: pose deltas, tempo/hold: ms
 *
 * Talks to: figure.js (consumes frames), plans.js and app.js (look exercises up by id).
 */

/** y of a joint centre touching the floor (floor line is at 140, limbs are 7px thick). */
const G = 136.5;
/** Hip height when standing with straight legs. */
const SY = G - 56;

const STAND = { hip: [100, SY], torso: 180, head: 180, aN: [8, 4], aF: [-6, -3], lN: [0, 0], lF: [0, 0], fN: 90, fF: 90 };
const FRONT_STAND = { hip: [100, SY], torso: 180, head: 180, aN: [10, 4], aF: [-10, -4], lN: [4, 0], lF: [-4, 0] };
const ALL_FOURS = { hip: [72, 108.5], torso: 102.8, head: 95, aN: { t: [107, G], b: 1 }, aF: { t: [103, G], b: 1 }, lN: [0, -90], lF: [-4, -90], fN: -90, fF: -90 };
const HIGH_PLANK = { hip: [90.9, 112.2], torso: 109, head: 115, aN: { t: [125, G], b: 1 }, aF: { t: [121, G], b: 1 }, lN: [-71, -71], lF: [-71, -71] };
const RUN_A = { aN: [-35, 55], aF: [35, 125] };
const RUN_B = { aN: [35, 125], aF: [-35, 55] };
const MAT = { type: 'mat', x1: 14, x2: 186 };

const EXERCISES = [
  /* ---------------- mobility ---------------- */
  {
    id: 'neck-tilts', name: 'Neck tilts', cat: 'mobility', view: 'front', pace: 4,
    cues: ['Stand or sit tall, shoulders down.', 'Drop one ear towards the shoulder, pause, come back up.', 'Slow and easy — never force it.'],
    base: FRONT_STAND, frames: [{}, { head: 155 }, {}, { head: 205 }], tempo: 1100, hold: 500,
  },
  {
    id: 'arm-circles', name: 'Arm circles', cat: 'mobility', pace: 2, wrap: true,
    cues: ['Arms long, big slow circles.', 'Half the reps forwards, half backwards.', 'Keep the ribs down, don\'t arch the back.'],
    base: STAND,
    frames: [{ aN: [0, 0], aF: [0, 0] }, { aN: [90, 90], aF: [90, 90] }, { aN: [180, 180], aF: [180, 180] }, { aN: [270, 270], aF: [270, 270] }],
    tempo: 420, hold: 0,
  },
  {
    id: 'cat-cow', name: 'Cat–cow', cat: 'mobility', pace: 4, props: [MAT],
    cues: ['Hands under shoulders, knees under hips.', 'Round the back up and tuck the chin (cat).', 'Then drop the belly and look forward (cow).'],
    base: ALL_FOURS, frames: [{ spine: 6, head: 55 }, { spine: -5, head: 125 }], tempo: 1400, hold: 400,
  },
  {
    id: 'leg-swings', name: 'Leg swings', cat: 'mobility', pace: 2,
    cues: ['Hold a wall or desk for balance.', 'Swing one leg forward and back, relaxed.', 'Grow the range little by little.'],
    base: { ...STAND, aF: [70, 85] }, frames: [{ lN: [45, 25] }, { lN: [-30, -22] }], tempo: 650, hold: 40,
  },
  {
    id: 'hip-flexor', name: 'Kneeling hip flexor stretch', cat: 'mobility', props: [MAT],
    cues: ['Half-kneel, front knee over the ankle.', 'Squeeze the back glute and shift the hips forward.', 'You should feel the front of the back hip.'],
    base: { hip: [95, 110.5], torso: 180, head: 180, aN: { t: [116, 104], b: 1 }, aF: { t: [113, 105], b: 1 }, lN: { t: [124, G], b: -1 }, lF: [-20, -90], fN: 90, fF: -90 },
    frames: [{}, { hip: [100, 112], torso: 184, lF: [-30.5, -90] }], tempo: 1300, hold: 900,
  },
  {
    id: 'forward-fold', name: 'Standing forward fold', cat: 'stretch',
    cues: ['Soft knees, hinge at the hips.', 'Let the head and arms hang heavy.', 'Breathe out and sink a little more each time.'],
    base: { ...STAND, lN: { t: [100, G], b: -1 }, lF: { t: [98, G], b: -1 } },
    frames: [{}, { hip: [90, 83], torso: 58, head: 28, spine: 5, aN: [4, 0], aF: [1, -3] }],
    tempo: 1500, hold: 1200,
  },
  {
    id: 'quad-stretch', name: 'Standing quad stretch', cat: 'stretch',
    cues: ['Stand on one leg, hold a wall if needed.', 'Pull the heel towards the glute.', 'Knees together, hips pushed slightly forward.'],
    base: STAND,
    frames: [{}, { lN: [-5, -165], fN: -150, aN: { t: [90, 82], b: 1 }, aF: [75, 95] }], tempo: 900, hold: 1600,
  },
  {
    id: 'child-pose', name: 'Child\'s pose', cat: 'stretch', props: [MAT],
    cues: ['Kneel, sit back onto the heels.', 'Walk the hands forward, forehead down.', 'Breathe into the back.'],
    base: { hip: [62, 121], torso: 82, head: 80, spine: 3, aN: { t: [133, G], b: -1 }, aF: { t: [130, G], b: -1 }, lN: [56, -90], lF: [54, -90], fN: -90, fF: -90 },
    frames: [{}, { spine: 5.5, hip: [62, 119.5] }], tempo: 1800, hold: 300,
  },
  {
    id: 'cobra', name: 'Cobra', cat: 'stretch', props: [MAT],
    cues: ['Lie face down, hands under the shoulders.', 'Press up gently, hips stay on the floor.', 'Shoulders away from the ears.'],
    base: { hip: [75, 131], torso: 90, head: 95, aN: { t: [104, G], b: 1 }, aF: { t: [101, G], b: 1 }, lN: [-85, -86], lF: [-86, -87], fN: -95, fF: -95 },
    frames: [{}, { torso: 140, head: 165, spine: -5 }], tempo: 1500, hold: 900,
  },

  /* ---------------- strength ---------------- */
  {
    id: 'squat', name: 'Squat', cat: 'strength', pace: 3,
    cues: ['Feet shoulder-width, toes slightly out.', 'Sit back and down, chest up, knees follow the toes.', 'Push the floor away to stand.'],
    base: { ...STAND, lN: { t: [100, G], b: -1 }, lF: { t: [98, G], b: -1 } },
    frames: [{}, { hip: [80, 106], torso: 148, head: 165, aN: [88, 90], aF: [86, 88] }], tempo: 1000, hold: 200,
  },
  {
    id: 'push-up', name: 'Push-up', cat: 'strength', pace: 3, props: [MAT],
    cues: ['Hands a bit wider than the shoulders, body in one line.', 'Lower the chest, elbows at ~45°.', 'Too hard? Knees on the floor or hands on the desk.'],
    base: HIGH_PLANK,
    frames: [{}, { hip: [93.6, 124.7], torso: 95.9, head: 100, lN: [-84.1, -84.1], lF: [-84.1, -84.1] }], tempo: 900, hold: 150,
  },
  {
    id: 'reverse-lunge', name: 'Reverse lunge', cat: 'strength', pace: 3,
    cues: ['Step one foot back and lower the back knee.', 'Front knee stays over the ankle.', 'Drive through the front heel to come up.'],
    base: { ...STAND, aN: [6, 4], aF: [-4, -2], lN: { t: [104, G], b: -1 }, lF: { t: [96, G], b: -1 } },
    frames: [{}, { hip: [92, 110], lF: { t: [56, 128], b: -1 }, fF: 35 }], tempo: 900, hold: 250,
  },
  {
    id: 'chair-dips', name: 'Chair dips', cat: 'strength', pace: 3, props: [{ type: 'chair', x: 42 }],
    cues: ['Hands on the edge of a stable chair (no wheels!).', 'Bend the elbows straight back, hips close to the chair.', 'Push back up without locking the elbows.'],
    base: { hip: [76, 103], torso: 175, head: 180, aN: { t: [70, 104], b: 1 }, aF: { t: [67, 104], b: 1 }, lN: { t: [118, G], b: -1 }, lF: { t: [115, G], b: -1 }, fN: 90, fF: 90 },
    frames: [{}, { hip: [78, 121] }], tempo: 900, hold: 150,
  },
  {
    id: 'glute-bridge', name: 'Glute bridge', cat: 'strength', pace: 3, props: [MAT],
    cues: ['Lie on your back, feet flat, knees bent.', 'Squeeze the glutes and lift the hips.', 'Shoulders to knees in one line, then lower slowly.'],
    base: { hip: [124.8, 130], torso: -90, head: -90, aN: [92, 92], aF: [90, 90], lN: { t: [150, G], b: -1 }, lF: { t: [147, G], b: -1 }, fN: 90, fF: 90 },
    frames: [{}, { hip: [118, 108], torso: -54.3 }], tempo: 1000, hold: 350,
  },
  {
    id: 'wall-sit', name: 'Wall sit', cat: 'strength', props: [{ type: 'wall', x: 58 }],
    cues: ['Back flat against the wall.', 'Slide down until the knees are at ~90°.', 'Hold and keep breathing.'],
    base: { hip: [68, 108.5], torso: 180, head: 180, aN: { t: [92, 104], b: 1 }, aF: { t: [90, 104], b: 1 }, lN: [90, 0], lF: [88, 2], fN: 90, fF: 90 },
    frames: [{}, { hip: [68, 109.5], lN: [92, 0] }], tempo: 1600, hold: 400,
  },
  {
    id: 'calf-raises', name: 'Calf raises', cat: 'strength', pace: 2,
    cues: ['Stand tall, hold a wall if you want.', 'Rise onto the balls of the feet.', 'Lower slowly, heels just touch.'],
    base: STAND, frames: [{}, { hip: [100, SY - 6], fN: 41, fF: 41 }], tempo: 700, hold: 250,
  },
  {
    id: 'superman', name: 'Superman', cat: 'strength', pace: 3, props: [MAT],
    cues: ['Lie face down, arms long in front.', 'Lift arms, chest and legs a few centimetres.', 'Hold one second, lower with control.'],
    base: { hip: [78, 131], torso: 90, head: 92, aN: [90, 90], aF: [91, 91], lN: [-88, -88], lF: [-89, -89], fN: -95, fF: -95 },
    frames: [{}, { torso: 99, head: 105, aN: [104, 104], aF: [105, 105], lN: [-99, -99], lF: [-100, -100] }], tempo: 900, hold: 400,
  },

  /* ---------------- core ---------------- */
  {
    id: 'plank', name: 'Forearm plank', cat: 'core', props: [MAT],
    cues: ['Elbows under the shoulders.', 'Squeeze glutes and belly — one straight line.', 'Don\'t let the hips sag or pike up.'],
    base: { hip: [85.4, 122.6], torso: 98.1, head: 100, aN: [0, 90], aF: [-2, 90], lN: [-81.9, -81.9], lF: [-81.9, -81.9] },
    frames: [{}, { spine: -1.2 }], tempo: 1600, hold: 400,
  },
  {
    id: 'dead-bug', name: 'Dead bug', cat: 'core', props: [MAT],
    cues: ['On your back, arms up, knees over the hips.', 'Lower the opposite arm and leg slowly.', 'Lower back stays glued to the floor.'],
    base: { hip: [120, 131], torso: -90, head: -90, aN: [180, 180], aF: [178, 178], lN: [180, 90], lF: [178, 90] },
    frames: [{}, { aN: [275, 275], lF: [95, 95] }, {}, { aF: [275, 275], lN: [95, 95] }], tempo: 1100, hold: 250,
  },
  {
    id: 'bird-dog', name: 'Bird dog', cat: 'core', props: [MAT],
    cues: ['On all fours, back flat.', 'Reach one arm forward and the opposite leg back.', 'Hips stay square, move slowly.'],
    base: ALL_FOURS,
    frames: [{}, { aN: [95, 95], lF: [-92, -92] }, {}, { aF: [95, 95], lN: [-92, -92] }], tempo: 1000, hold: 450,
  },
  {
    id: 'side-plank', name: 'Side plank', cat: 'core', view: 'front', props: [MAT],
    cues: ['Elbow under the shoulder, feet stacked.', 'Lift the hips into one straight line.', 'Too hard? Bottom knee on the floor.'],
    base: { hip: [94.2, 117.9], torso: 104.6, head: 110, aN: [0, 90], aF: [180, 180], lN: [-75.4, -75.4], lF: [-75.4, -75.4], fN: 20, fF: 20 },
    frames: [{}, { aF: [172, 176] }], tempo: 1600, hold: 400,
  },
  {
    id: 'crunch', name: 'Crunch', cat: 'core', pace: 3, props: [MAT],
    cues: ['On your back, knees bent, feet flat.', 'Curl the shoulders off the floor, reach to the knees.', 'Lower with control, don\'t pull the neck.'],
    base: { hip: [124.8, 130], torso: -90, head: -90, aN: [140, 140], aF: [138, 138], lN: { t: [150, G], b: -1 }, lF: { t: [147, G], b: -1 }, fN: 90, fF: 90 },
    frames: [{}, { torso: -115, head: -125, spine: 3, aN: [112, 108], aF: [110, 106] }], tempo: 800, hold: 300,
  },
  {
    id: 'leg-raises', name: 'Leg raises', cat: 'core', props: [MAT],
    cues: ['On your back, hands by your sides.', 'Legs straight, lift them to vertical.', 'Lower slowly, stop before the heels touch.'],
    base: { hip: [110, 131], torso: -90, head: -90, aN: [92, 92], aF: [90, 90], lN: [100, 100], lF: [99, 99] },
    frames: [{}, { lN: [170, 170], lF: [169, 169] }], tempo: 1100, hold: 250,
  },

  /* ---------------- cardio ---------------- */
  {
    id: 'jumping-jacks', name: 'Jumping jacks', cat: 'cardio', view: 'front',
    cues: ['Jump the feet out while the arms go up.', 'Land soft on the balls of the feet.', 'Neighbours downstairs? Step out instead of jumping.'],
    base: FRONT_STAND,
    frames: [{}, { hip: [100, 83.9], aN: [160, 168], aF: [-160, -168], lN: [20, 20], lF: [-20, -20] }], tempo: 300, hold: 60,
  },
  {
    id: 'high-knees', name: 'High knees', cat: 'cardio',
    cues: ['Run in place, knees up to hip height.', 'Pump the arms.', 'Stay light and quick.'],
    base: { ...STAND, torso: 178 },
    frames: [{ lN: [90, 0], lF: [0, 0], ...RUN_B }, { lN: [0, 0], lF: [88, 2], ...RUN_A }], tempo: 260, hold: 30,
  },
  {
    id: 'butt-kicks', name: 'Butt kicks', cat: 'cardio',
    cues: ['Jog in place.', 'Kick the heels up towards the glutes.', 'Short, quick steps.'],
    base: { ...STAND, torso: 176 },
    frames: [{ lN: [-8, -160], fN: -120, lF: [0, 0], fF: 90, ...RUN_B }, { lN: [0, 0], fN: 90, lF: [-8, -160], fF: -120, ...RUN_A }], tempo: 260, hold: 30,
  },
  {
    id: 'mountain-climbers', name: 'Mountain climbers', cat: 'cardio', props: [MAT],
    cues: ['High plank, hands under the shoulders.', 'Drive one knee to the chest, then switch fast.', 'Hips low and steady.'],
    base: HIGH_PLANK,
    frames: [{ lN: { t: [103, 127], b: -1 }, lF: [-71, -71] }, { lN: [-71, -71], lF: { t: [100, 127], b: -1 } }], tempo: 260, hold: 40,
  },
  {
    id: 'shadow-boxing', name: 'Shadow boxing', cat: 'cardio',
    cues: ['Staggered stance, fists up by the chin.', 'Throw quick straight punches, alternate arms.', 'Bounce lightly on the feet.'],
    base: { hip: [100, 84], torso: 176, head: 180, lN: { t: [112, G], b: -1 }, lF: { t: [86, G], b: -1 }, fN: 90, fF: 70, aN: [25, 165], aF: [35, 170] },
    frames: [{}, { aN: [90, 92] }, {}, { aF: [90, 92], torso: 172 }], tempo: 220, hold: 120,
  },
  {
    id: 'burpees', name: 'Burpees', cat: 'cardio', pace: 4, props: [MAT],
    cues: ['Squat, hands on the floor.', 'Jump or step the feet back to a plank, then back in.', 'Stand up (or jump) with arms overhead.'],
    frames: [
      STAND,
      { hip: [86, 118], torso: 110, head: 120, aN: { t: [125, G], b: 1 }, aF: { t: [121, G], b: 1 }, lN: { t: [92, G], b: -1 }, lF: { t: [90, G], b: -1 }, fN: 90, fF: 90 },
      { ...HIGH_PLANK, fN: 12, fF: 12 },
      { hip: [86, 118], torso: 110, head: 120, aN: { t: [125, G], b: 1 }, aF: { t: [121, G], b: 1 }, lN: { t: [92, G], b: -1 }, lF: { t: [90, G], b: -1 }, fN: 90, fF: 90 },
      { hip: [100, SY - 9], torso: 180, head: 185, aN: [172, 178], aF: [168, 175], lN: [2, 0], lF: [-2, 0], fN: 25, fF: 25 },
    ],
    tempo: 380, hold: 120,
  },
];

/** Exercises by id. */
const EXERCISE_BY_ID = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

/** Category labels and display order. */
const CATEGORIES = {
  mobility: 'Mobility',
  strength: 'Strength',
  core: 'Core',
  cardio: 'Cardio',
  stretch: 'Stretch',
};

if (typeof module !== 'undefined') module.exports = { EXERCISES, EXERCISE_BY_ID, CATEGORIES };
