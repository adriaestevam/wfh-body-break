# Body break

A small static page that guides a home workout during remote-work dead time:
mobility, strength, core, cardio and a cool-down, in 30, 45 or 60 minutes.
Every exercise has an animated figure, so you don't need to remember the names.

No build step, no dependencies, no tracking. The only thing it stores is your
last session's block times (in `localStorage`) to compare against.

## Run locally

Open `index.html` in a browser. That's it.

If you'd rather use a local server:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## How it works

| File | What it does |
| --- | --- |
| `js/figure.js` | 2D rig (forward + inverse kinematics) that draws a figure from a pose and animates between keyframes. |
| `js/exercises.js` | Exercise library: name, category, cues and the poses for each movement. |
| `js/plans.js` | The 30 / 45 / 60 min routines: blocks, rounds, reps or seconds, rests. |
| `js/app.js` | UI: routine overview, exercise library, guided player (timers, beeps, wake lock) and summary. |
| `css/styles.css` | Notion-like styling, Inter font. |

### Player

- **Timed steps** count down and move on by themselves (beeps at 3-2-1; "each side" steps beep halfway to switch).
- **Rep steps** are self-paced: a stopwatch shows how long you're taking, press **Done** when finished.
- Each block has its own clock; the summary compares planned vs today vs last time.
- Keys: `Space` pause, `→` next, `←` back, `Esc` exit.

### Editing a routine

Change the items in `js/plans.js`:

```js
reps('squat', 12)                 // 12 reps
reps('reverse-lunge', 8, EACH)    // 8 reps each side
secs('plank', 40)                 // 40 s countdown
secs('side-plank', 60, EACH)      // 60 s total, beep at 30 s to switch
```

### Adding an exercise

Add an entry to `EXERCISES` in `js/exercises.js`. Poses use absolute angles
(0 = down, 90 = forward, 180 = up, -90 = back) or IK targets for hands/feet; see
the header of `js/figure.js`.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository.
2. Repository → **Settings → Pages** → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. It will be live at `https://<user>.github.io/<repo>/`.
