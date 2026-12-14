/**
 * plans.js — the three routines (30 / 45 / 60 min).
 *
 * A plan is a list of blocks. A block runs its items `rounds` times:
 *   - `rest` seconds between items (0 = go straight to the next one)
 *   - `roundRest` seconds between rounds
 * An item is either reps-based (self-paced, a stopwatch measures how long it took)
 * or time-based (a countdown that moves on by itself). `sides: true` means
 * "each side": reps are per side, and a timed item beeps halfway to switch.
 *
 * Talks to: app.js (buildSteps / estimates). Exercise ids come from exercises.js.
 */

/** Reps item. @param {string} ex exercise id @param {number} n reps @param {Object} [o] extra fields @returns {Object} */
const reps = (ex, n, o = {}) => ({ ex, reps: n, ...o });
/** Timed item. @param {string} ex exercise id @param {number} s seconds @param {Object} [o] extra fields @returns {Object} */
const secs = (ex, s, o = {}) => ({ ex, secs: s, ...o });
const EACH = { sides: true };

const PLANS = {
  30: {
    blocks: [
      { name: 'Warm-up', cat: 'mobility', rounds: 1, rest: 0, items: [
        reps('neck-tilts', 5, EACH), reps('arm-circles', 10), reps('cat-cow', 8),
        reps('leg-swings', 10, EACH), secs('hip-flexor', 60, EACH), secs('forward-fold', 30),
      ] },
      { name: 'Strength', cat: 'strength', rounds: 2, rest: 20, roundRest: 60, items: [
        reps('squat', 12), reps('push-up', 8), reps('reverse-lunge', 8, EACH), reps('chair-dips', 10), reps('glute-bridge', 12),
      ] },
      { name: 'Core', cat: 'core', rounds: 1, rest: 20, items: [
        secs('plank', 40), secs('dead-bug', 40), secs('bird-dog', 40), secs('side-plank', 60, EACH), secs('crunch', 40),
      ] },
      { name: 'Cardio', cat: 'cardio', rounds: 2, rest: 15, roundRest: 30, items: [
        secs('jumping-jacks', 30), secs('high-knees', 30), secs('mountain-climbers', 30), secs('shadow-boxing', 30),
      ] },
      { name: 'Cool-down', cat: 'stretch', rounds: 1, rest: 0, items: [
        secs('child-pose', 45), secs('cobra', 30), secs('quad-stretch', 60, EACH), secs('forward-fold', 30),
      ] },
    ],
  },
  45: {
    blocks: [
      { name: 'Warm-up', cat: 'mobility', rounds: 1, rest: 0, items: [
        reps('neck-tilts', 6, EACH), reps('arm-circles', 12), reps('cat-cow', 10),
        reps('leg-swings', 12, EACH), secs('hip-flexor', 60, EACH), secs('forward-fold', 30),
      ] },
      { name: 'Strength', cat: 'strength', rounds: 3, rest: 20, roundRest: 60, items: [
        reps('squat', 12), reps('push-up', 8), reps('reverse-lunge', 8, EACH), reps('chair-dips', 10), reps('glute-bridge', 12),
      ] },
      { name: 'Core', cat: 'core', rounds: 2, rest: 15, roundRest: 30, items: [
        secs('plank', 40), secs('dead-bug', 40), secs('side-plank', 60, EACH), secs('bird-dog', 40), secs('leg-raises', 30),
      ] },
      { name: 'Cardio', cat: 'cardio', rounds: 3, rest: 15, roundRest: 30, items: [
        secs('jumping-jacks', 30), secs('high-knees', 30), secs('mountain-climbers', 30), secs('butt-kicks', 30),
      ] },
      { name: 'Cool-down', cat: 'stretch', rounds: 1, rest: 0, items: [
        secs('child-pose', 60), secs('cobra', 30), secs('quad-stretch', 60, EACH), secs('hip-flexor', 60, EACH), secs('forward-fold', 30),
      ] },
    ],
  },
  60: {
    blocks: [
      { name: 'Warm-up', cat: 'mobility', rounds: 1, rest: 0, items: [
        reps('neck-tilts', 6, EACH), reps('arm-circles', 12), reps('cat-cow', 10),
        reps('leg-swings', 12, EACH), secs('hip-flexor', 60, EACH), secs('forward-fold', 30),
      ] },
      { name: 'Strength', cat: 'strength', rounds: 3, rest: 20, roundRest: 60, items: [
        reps('squat', 15), reps('push-up', 10), reps('reverse-lunge', 10, EACH), reps('chair-dips', 12), reps('glute-bridge', 15), reps('superman', 10),
      ] },
      { name: 'Finisher', cat: 'strength', rounds: 1, rest: 15, items: [
        secs('wall-sit', 45), reps('calf-raises', 20),
      ] },
      { name: 'Core', cat: 'core', rounds: 2, rest: 15, roundRest: 30, items: [
        secs('plank', 45), secs('dead-bug', 40), secs('side-plank', 60, EACH), secs('bird-dog', 40), secs('crunch', 40), secs('leg-raises', 30),
      ] },
      { name: 'Cardio', cat: 'cardio', rounds: 3, rest: 20, roundRest: 40, items: [
        secs('jumping-jacks', 40), secs('burpees', 30), secs('high-knees', 40), secs('mountain-climbers', 30), secs('shadow-boxing', 40),
      ] },
      { name: 'Cool-down', cat: 'stretch', rounds: 1, rest: 0, items: [
        secs('child-pose', 60), secs('cobra', 30), secs('quad-stretch', 60, EACH), secs('hip-flexor', 60, EACH), secs('forward-fold', 30),
      ] },
    ],
  },
};

/** Seconds of the "get ready" countdown and of the pause between blocks. */
const GET_READY = 8;
const BLOCK_BREAK = 20;

if (typeof module !== 'undefined') module.exports = { PLANS, GET_READY, BLOCK_BREAK };
