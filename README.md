# PlantCare Scan

**Identify a plant. Understand its needs. Grow your garden.**

PlantCare Scan is a free, bilingual (English and Greek) Progressive Web App (PWA) for identifying plants from a single photo and organizing their care. No end-user account is required.

[**Open or install the live app**](https://plantcare-scan.neksigalas.chatgpt.site/) · [**Download the source code**](https://github.com/neksigalas/plantcare-scan/archive/refs/heads/main.zip)

![PlantCare Scan illustrated feature preview](docs/preview.svg)

*Illustrated preview based on the app's home screen and care dashboard.*

## Features

- **Plant identification:** Photograph a plant using the full-screen camera or choose an existing image. Pl@ntNet supports over 87,000 species worldwide.
- **Care guidance:** For supported care profiles, get watering, soil moisture, light, fertilizer, micronutrients and general care recommendations.
- **My plants:** Optionally save the photo and care guide to your device. Browse, search, reopen and remove saved plants without a new identification.
- **Watering journal:** Log watering or a soil check, choose a check interval, view your history, and see reminders when the app is opened.
- **Calendar reminders:** Download a calendar event (.ics) for an external reminder. Import it into your calendar to receive its alerts.
- **Health check (beta):** Photograph a symptomatic leaf or stem for possible disease or pest matches. The health model covers a limited set of species and conditions.
- **English and Greek:** Switch at any time using the EL/EN button; the app, instructions and local care profiles are bilingual.
- **PWA:** Install from a compatible browser. Saved records remain local to the device and can be reopened without another online identification.

## Install on your phone

1. Open [PlantCare Scan](https://plantcare-scan.neksigalas.chatgpt.site/) in your mobile browser.
2. On iPhone/iPad, use Safari: **Share → Add to Home Screen → Add**.
3. On Android, use Chrome: **Menu → Install app / Add to Home Screen**.
4. Launch PlantCare Scan from your home screen. The app also works directly in your browser.

On desktop, use the browser's install option or simply open the website.

## Example identification

<img src="docs/monstera-example.jpg" alt="Potted Monstera deliciosa, an example plant photo" width="360">

In testing, Pl@ntNet identified this Monstera deliciosa with an approximately 85–86% model score and displayed its care profile in both supported languages. The model score is not a guarantee of correct identification.

*Example photo: Maja Dumat, “Potted form,” via the [NC State Extension Gardener Plant Toolbox](https://plants.ces.ncsu.edu/plants/monstera-deliciosa/), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Resized for documentation.*

## Privacy and free usage

The online recognition and health check use the [Pl@ntNet API](https://my.plantnet.org/). Photos are sent for identification and are not stored by the PlantCare Scan service. Pl@ntNet states that photos are processed in volatile memory. The app keeps saved plants and journal entries in IndexedDB on your device; they are not synced across devices. Clearing browser/app data may remove the album.

The public deployment uses the [Pl@ntNet free plan](https://my.plantnet.org/pricing): up to **500 shared online requests per day**, covering both identification and health checks, with no automatic billing. If online plant identification is unavailable, the application offers local fallback models for a smaller set of species. Health checks require online access.

## Develop or self-host

The application is written in browser-native HTML, CSS and JavaScript with a minimal Cloudflare Worker. A live hosted installation does not require the user to obtain a key. Self-hosters must use their own Pl@ntNet developer account and private API key.

Requirements: Node.js, npm and Python 3.

```bash
git clone https://github.com/neksigalas/plantcare-scan.git
cd plantcare-scan
npm install
npm run build
```

For local development, create an untracked `.dev.vars` file:

```dotenv
PLANTNET_API_KEY=YOUR_OWN_PRIVATE_KEY
```

Then run:

```bash
npm run dev
```

Open the local URL printed by Wrangler. To deploy to your own Cloudflare account, authenticate Wrangler, add `PLANTNET_API_KEY` as a Worker secret using `npx wrangler secret put PLANTNET_API_KEY`, and run `npm run deploy`. **Never commit credentials or expose them in browser code.** A static GitHub Pages deployment alone cannot run the server-side API proxy.

### Project structure

- `web/` — PWA interface, bilingual care data, service worker, album and watering journal.
- `worker/handler.js` — server-side Pl@ntNet proxy with bounded requests and origin checks.
- `scripts/build-worker.py` — generates the deployable Worker and embeds static assets.
- `docs/` — documentation artwork and example photo.

## Limitations

AI identification is probabilistic. A photograph cannot directly measure physical size, soil moisture, nutrient deficiencies or definitively diagnose disease. Care profiles are curated for a subset of plant species and genera; not all recognized species have individual guidance. Watering reminders prompt soil checks, not automatic watering. Confirm suspicious symptoms with an expert before treatment, especially for toxic plants or pesticides.

## Acknowledgments

- [Pl@ntNet](https://plantnet.org/) — online plant recognition and disease detection.
- [Pl@ntNet PlantCLEF2024 MobileNetV4](https://huggingface.co/PlantNet/mobilenetv4-conv-s-plantclef2024) — local fallback model (Apache 2.0).
- [House plant image detection ONNX](https://huggingface.co/onnx-community/house-plant-image-detection-ONNX) — additional local houseplant fallback (Apache 2.0).
- [NC State Extension Gardener Plant Toolbox](https://plants.ces.ncsu.edu/), [University of Minnesota Extension](https://extension.umn.edu/), and [Royal Horticultural Society](https://www.rhs.org.uk/) — horticultural guidance.
- ONNX Runtime Web, Transformers.js and the model authors.

This repository contains application source code for review and personal deployment; third-party models and the example photograph retain their respective licenses.
