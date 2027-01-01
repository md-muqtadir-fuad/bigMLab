# bigM Lab

Website for bigM Lab, [bigmlab.com](https://bigmlab.com/): a one-page main site, plus **About us**, **Terms & Conditions**, **Privacy Policy** and **Legal Notice** pages.
Plain HTML, CSS and JavaScript, with no build step.

## Structure

```
bigMLab/
├── index.html              # One-page site: Hero, What we do, Contact
├── oda.html                # Product: Open Download Accelerator
├── oda/                    # Its privacy policy and share picture (the program links here)
├── about.html              # About us
├── terms.html              # Terms & Conditions
├── privacy.html            # Privacy Policy (update it before adding analytics, forms or ads)
├── notice.html             # Legal Notice: owner, copyright, reporting copied content
├── 404.html                # Page not found
├── sitemap.xml             # Page list for search engines (update when pages change)
├── robots.txt              # Lets search engines in and points to the sitemap
├── wrangler.jsonc          # How Cloudflare publishes the site
├── .assetsignore           # Files that are kept off the website
└── assets/
    ├── css/style.css       # Shared styles
    ├── css/oda.css         # Styles for oda.html only
    ├── js/main.js          # Mobile menu, footer year
    ├── js/consent.js       # Cookie choice; loads Google Analytics only after Accept
    ├── js/oda.js           # Download demo and dark/light picture on oda.html
    ├── js/lost.js          # Particle number on the 404 page
    ├── js/hero.js          # Interactive particle hero: neuron blast, rocket flight, website maker
    ├── oda/                # Pictures of Open Download Accelerator (from its own repository, docs/)
    ├── img/
    │   ├── logo.svg        # Logo v3 for dark backgrounds (white + blue)
    │   ├── icon.svg        # Icon only, for dark backgrounds
    │   ├── favicon.svg     # Icon on a dark rounded square
    │   ├── icon-512.png    # Icon for phones and search results
    │   └── og-image.png    # Preview picture when the site is shared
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

Work happens on the `development` branch. Merging it into `main` updates [bigmlab.com](https://bigmlab.com/).

- New page: add it to `sitemap.xml`.
- New release of Open Download Accelerator: change the version in `oda.html` (search for the old number).
- New file that visitors should not see: add it to `.assetsignore`.
