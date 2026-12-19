# bigMLab

Website for bigMLab: a one-page main site, plus an **About us** page and a **Terms & Conditions** page.
Plain HTML, CSS and JavaScript, with no build step.

## Structure

```
bigMLab/
├── index.html              # One-page site: Hero, What we do, Projects, Contact
├── about.html              # About us
├── terms.html              # Terms & Conditions
└── assets/
    ├── css/style.css       # Shared styles
    ├── js/main.js          # Mobile menu, footer year
    ├── img/
    │   ├── logo.svg        # Logo v3 for dark backgrounds (white + blue)
    │   ├── icon.svg        # Icon only, for dark backgrounds
    │   └── favicon.svg     # Icon on a dark rounded square
    └── fonts/
        ├── onest-latin.woff2  # Onest variable font, Latin subset for the web
        └── OFL.txt            # Font license (keep it next to the font)
```

## Design

| Role       | Value                                   |
|------------|-----------------------------------------|
| Background | `#0A0A0B` (near-black)                  |
| Surfaces   | `#121214`, `#19191C`, `#232327`         |
| Text       | `#F2F2F3`, muted `#9B9BA1`              |
| Accent     | `#0250DF` (brand blue), fills only      |
| Font       | Onest (SIL OFL), from the logo kit      |

Brand blue is used for buttons and dots, never as text on the dark
background: saturated blue text on near-black looks blurry.
All colors are CSS variables at the top of [assets/css/style.css](assets/css/style.css).

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Deploy

GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / root**.
