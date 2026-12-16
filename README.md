# Crown Cuts: a barber shop you can walk into

A scroll-driven website for a men's barber studio. As you scroll, the glass doors open, the camera glides inside, a customer takes the chair, picks a style, gets the cut, and checks the result in the mirror. Below the story are a style picker, the price list, the studio and a booking form.

It works on desktop and phone, and it's plain HTML, CSS and JavaScript with no build step.

<p align="center">
  <a href="promo/crown-cuts-reel.mp4"><img src="promo/cover-4x5.jpg" width="480" alt="Crown Cuts on a laptop and a phone"></a>
  <br><sub>Click the image to watch the 24-second promo video</sub>
</p>

> **Placeholders:** the name "Crown Cuts", the barbers, address and phone number are placeholders until the real salon details are added.

---

## The story

The page opens on a pinned "film" that you play by scrolling. Each step has its own caption, and a rail on the right shows where you are.

![The six steps of the scroll story](docs/story-strip.jpg)

| # | Step | What happens on screen |
|---|------|------------------------|
| 01 | **The door** | The "Crown Cuts" title flies toward you and blurs out as the glass doors open. The camera glides in to the empty chair. |
| 02 | **Take the chair** | The customer walks in, the barber spins the chair round for him, he sits and the cape goes on. |
| 03 | **Choose the look** | The barber holds up a tablet of styles, and the customer points at one and nods. |
| 04 | **The cut** | Scissors and comb, close up. |
| 05 | **The finish** | A light mist, product worked in, and the shape set. |
| 06 | **The reveal** | The mirror check, with a "Book your chair" button. |

Each shot fades into the next, the camera slowly pushes in during every shot, and on desktop it follows the mouse slightly.

## After the story

| Section | What it does |
|---------|--------------|
| **Choose your style** | Six cuts (skin fade, textured crop, pompadour, side part, buzz cut, curly top) shown on the same man. Pick one to see its description, time and price. **Book this style** fills in the booking form for you. |
| **Services and prices** | Four cards (haircuts, beard and shave, hair care, colour and grooming) in ₹, with times. They tilt in 3D under the mouse. |
| **The studio** | A side-scrolling carousel of the chair, station, pole, trimmer, dryer, products, cape and trolley. |
| **Book** | Pick a service, barber, day and time to see the total before confirming. This is a demo, so nothing is sent. |

<p align="center">
  <img src="screens/story/desk-styles.jpg" width="62%" alt="Style picker on desktop">
  &nbsp;
  <img src="screens/story/mob-5-choose.jpg" width="22%" alt="Choose the look on a phone">
</p>

---

## Design

### Look and feel
A dark, warm barbershop at night: black marble, brass lamps and gold light. The type is big and condensed, and the colours are kept few.

| Token | Colour | Use |
|-------|--------|-----|
| `--bg` | `#0d0c0b` | Page background |
| `--bg2` / `--card` | `#161412` / `#1d1a17` | Sections and cards |
| `--line` | `#3a3127` | Borders |
| `--ink` | `#f4ede1` | Main text |
| `--mute` | `#bfb3a2` | Secondary text |
| `--gold` | `#d9a646` | Buttons, highlights, rail |
| `--gold2` | `#f3d08a` | Prices, hover |

**Fonts:** [Anton](https://fonts.google.com/specimen/Anton) for headings and prices, [Manrope](https://fonts.google.com/specimen/Manrope) for everything else.

### Desktop and phone
- **Desktop:** the picture fills the screen and moves slightly to the right, with a soft fade on its left edge so the captions sit on dark space.
- **Phone:** the picture takes the top of the screen and the words sit underneath. Each shot keeps the people in view as the crop changes.
- **Reduced motion:** if the device asks for less motion, the scroll film is replaced by still pictures of each step.

<p align="center">
  <img src="screens/story/mob-3-sit.jpg" width="24%" alt="Take the chair on a phone">
  &nbsp;
  <img src="screens/story/mob-styles.jpg" width="24%" alt="Style picker on a phone">
</p>

---

## How it works

- **The scroll film:** each story clip is a sequence of WebP frames (`media/<clip>/1280/NNN.webp`, 380 frames in all). A `<canvas>` draws the frame that matches the scroll position, so scrolling forward or back plays the film forward or back.
- **Smooth scroll:** [Lenis](https://github.com/darkroomengineering/lenis) (`vendor/lenis.min.js`).
- **Loading:** frames load in the background with a gold loading bar. The page works before they finish and fills in the gaps as they arrive.
- **No framework:** `index.html`, `css/style.css` and `js/main.js` are the whole site.

The timing of each shot is set in one table at the top of `js/main.js`:

```js
const SEG = [
  { k: 'door',   n: 84, w: 1.5 },   // k = folder, n = frames, w = how much scroll it takes
  { k: 'sit',    n: 84, w: 1.6 },
  { k: 'choose', n: 72, w: 1.2 },
  { k: 'cut',    n: 60, w: 1.1 },
  { k: 'spray',  n: 36, w: .75 },
  { k: 'reveal', n: 44, w: .9 }
];
```

Prices, styles and barbers are plain lists in the same file (`SVC`, `STYLES`, `BARBERS`).

### Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Open it through a local server rather than straight from the file, so the frames load.

---

## How the footage was made

The film was made with **Kling AI** from the shop's own reference images and photos.

1. **Still frames:** Kling's image tools made the shopfront, the empty interior, and the starting frame of each shot with the barber and customer (`production/frames/`).
2. **Video clips:** Kling image-to-video turned each starting frame into a 5–7 second clip. The prompts are in [`production/kling.json`](production/kling.json).
3. **Frames for the web:** [`production/frames.py`](production/frames.py) cuts each clip into WebP frames 1280px wide.
4. **Same customer throughout:** the customer is the man in the shop's own photo (`production/frames/customer-ref.jpg`). He appears in the walk-in, the style picker and the reveal.

## Promo videos

Both are 24 seconds and show the site on a laptop and a phone, playing the story and ending on a "Book your chair" card. They're silent, so add music when posting.

| File | Size | Use it for |
|------|------|------------|
| [`promo/crown-cuts-reel.mp4`](promo/crown-cuts-reel.mp4) | 1080×1920 (9:16) | Instagram Reels and Stories |
| [`promo/crown-cuts-feed-4x5.mp4`](promo/crown-cuts-feed-4x5.mp4) | 1080×1350 (4:5) | Instagram feed and LinkedIn posts |

They're made from screen recordings of the real site by the scripts in `production/promo/`: `capture.js` records the desktop and phone, and `compose.py` / `compose45.py` lay out each frame.

---

## Project layout

```
index.html            the site
css/style.css         all styles
js/main.js            scroll film, style picker, prices, booking
vendor/lenis.min.js   smooth scroll
media/<clip>/1280/    story frames (WebP)
assets/               cut-out photos of the barber and kit; assets/styles/ holds the six style photos
promo/                promo videos and covers
screens/, docs/       screenshots used in this README
production/           Kling start frames, prompts and the scripts that build frames and videos
classic.html, video/  the earlier version of the site (video hero), kept for reference
```

## To do

- [ ] Add the real salon name, address, phone or WhatsApp, opening hours and barbers
- [ ] Connect the booking form to a real booking or WhatsApp message
- [ ] Add the real price list
