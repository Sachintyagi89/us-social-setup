# US Social Setup

A step-by-step guide website. It walks a person in India through setting up one iPhone for US TikTok, Instagram and YouTube accounts, with a dedicated US proxy.

The method comes from a public guide by @vatsal_sanghvi on X. The site adds tips from a real setup run.

## View it locally

Open `index.html` in a browser. No build step and no server are needed.

If you prefer a local server, run this in the project folder, then open http://localhost:8000:

```sh
python3 -m http.server 8000
```

## Hosting

GitHub Pages serves the site from the root of the `main` branch:
https://sachintyagi89.github.io/us-social-setup/

All paths are relative. The empty `.nojekyll` file tells GitHub Pages to serve the files as they are.

## Files

- `index.html`: all content, steps, daily rules and troubleshooting
- `styles.css`: layout, light and dark themes, print styles for the daily rules
- `app.js`: the step-by-step wizard, saved progress, copy buttons
- `assets/favicon.svg`: site icon

## Privacy

No analytics, no cookies, no trackers. Progress is saved in the browser's `localStorage` only. The only external resource is Google Fonts.
