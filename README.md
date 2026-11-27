# Lifrio website

The public Lifrio Cadence product website. The `dist/` directory contains the HTML, CSS, JavaScript and media served by Firebase Hosting. The site has no build step.

## Preview locally

From the repository root, run:

```sh
python -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000/). The product brief and brand palette are available at `/investors.html` and `/palette.html`.

## Deploy

Use the Firebase CLI with an account that has access to the `lifrio` project:

```sh
firebase deploy --only hosting --project lifrio
```

The waitlist submits to Firebase. Its access rules are in `firestore.rules`. A Hosting-only deploy does not deploy those rules.
