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
    │   ├── logo.svg        # Logo for dark backgrounds (white + blue)
    │   ├── icon.svg        # Icon only, for dark backgrounds
    │   └── favicon.svg     # Icon on a black rounded square
    └── fonts/
        ├── Onest-Variable.ttf
        └── OFL.txt         # Font license (keep it next to the font)
```

## Design

| Role       | Value                  |
|------------|------------------------|
| Background | `#000000`              |
| Text       | `#FFFFFF`              |
| Accent     | `#0250DF` (brand blue) |
| Font       | Onest (SIL OFL)        |

All colors are CSS variables at the top of [assets/css/style.css](assets/css/style.css).

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Deploy

GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / root**.
