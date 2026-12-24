# PlantCare Scan

**Identify a plant. Understand its needs. Grow your garden.**

PlantCare Scan is a bilingual (Greek and English), mobile-first Progressive Web App (PWA) for plant recognition, care guidance and organizing your personal garden. No end-user account is required.

[**Open PlantCare Scan**](https://plantcare-scan.devs.surf/) · [Install on your phone](#install-the-app)

![PlantCare Scan feature mockup showing home and care guide](docs/mockup.png)

*Illustrative product mockup based on actual PlantCare Scan v11 interface; sample plant, not a customer's data.*

## What you can do

- **Identify a plant:** Take a photo or choose one from your phone gallery.
- **Learn about its care:** View suggested light, watering, soil and fertilizing information for supported species.
- **Build your personal garden:** Save selected plants to a local album; search, reopen or remove them.
- **Keep a watering journal:** Record watering or soil checks, set check intervals and see your history.
- **Add a calendar reminder:** Export a calendar event (.ics) and import it into your calendar for a reminder.
- **Check plant health (beta):** Photograph visible symptoms for possible matches within the model's coverage.

The app uses Pl@ntNet for online recognition. Local recognition fallback covers a smaller catalogue. All AI results need confirmation; a photo alone cannot reliably determine root health, soil moisture or nutrient levels.

## Install the app

1. Open [plantcare-scan.devs.surf](https://plantcare-scan.devs.surf/) on your phone.
2. **iPhone / iPad:** open in Safari, tap Share, choose Add to Home Screen, then Add.
3. **Android:** open in Chrome, tap the three-dot menu, choose Install app or Add to Home Screen.
4. Launch the new icon and choose Greek or English. You can also use the website without installing.

## Example plant

<img src="docs/monstera-example.jpg" alt="Potted Monstera deliciosa" width="360">

In testing, this Monstera deliciosa was identified with an approximate 85–86% model score. A score describes the model's output, not a guarantee of correct identification.

Photo: Maja Dumat, “Potted form,” via the [NC State Extension Gardener Plant Toolbox](https://plants.ces.ncsu.edu/plants/monstera-deliciosa/), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Resized for documentation.

## Privacy and availability

Photos sent for **online recognition or health checks** are processed by [Pl@ntNet](https://my.plantnet.org/); they are not stored by the PlantCare Scan application service. Photos and records you choose to save stay in the device's browser storage and do not sync across devices. Clearing the app/browser's data may erase the album. Internet access is needed for online identification and first model download. Online recognition uses a shared free-tier quota (availability may vary).

PlantCare Scan is a gardening aid, not a professional diagnosis or an automated watering system. Confirm suspicious symptoms with an expert before treatment, especially for toxic plants or pesticides.

---

## Ελληνικά

Το PlantCare Scan είναι δίγλωσση εφαρμογή για την αναγνώριση και φροντίδα φυτών.

- Φωτογράφισε ένα φυτό ή επίλεξε εικόνα από τη συλλογή.
- Δες πιθανό είδος και ενδεικτικές οδηγίες φροντίδας.
- Αποθήκευσε τα φυτά σου στη συσκευή και κράτησε ημερολόγιο ποτίσματος.
- Πρόσθεσε υπενθύμιση στο ημερολόγιο της συσκευής ή δοκίμασε τον έλεγχο υγείας (beta).

**Εγκατάσταση:** Άνοιξε [plantcare-scan.devs.surf](https://plantcare-scan.devs.surf/) και επίλεξε «Προσθήκη στην οθόνη αφετηρίας» (Safari σε iPhone) ή «Εγκατάσταση εφαρμογής» (Chrome σε Android).

Η online αναγνώριση στέλνει την εικόνα στο Pl@ntNet για επεξεργασία. Το άλμπουμ που επιλέγεις να αποθηκεύσεις και το ημερολόγιο μένουν στη συσκευή. Η αναγνώριση είναι ενδεικτική, όχι εγγυημένη διάγνωση.

## Develop or self-host

This repository includes the application source. The app combines native HTML, CSS and JavaScript with a minimal Cloudflare Worker. A static GitHub Pages deployment alone cannot run its server-side recognition API proxy.

Requirements: Node.js, npm and Python 3.

```bash
git clone https://github.com/neksigalas/plantcare-scan.git
cd plantcare-scan
npm install
npm run build
npm run dev
```

For local recognition API use, configure your own Pl@ntNet developer key in an untracked `.dev.vars` file:

```dotenv
PLANTNET_API_KEY=YOUR_OWN_PRIVATE_KEY
```

For deployment to your own Cloudflare account, configure the Worker secret with `npx wrangler secret put PLANTNET_API_KEY` and use `npm run deploy`. **Never commit credentials or include private API keys in browser code.**

### Project structure

- `web/` — PWA interface, bilingual care data, service worker, album and watering journal.
- `worker/handler.js` — server-side Pl@ntNet proxy.
- `scripts/build-worker.py` — deployable Worker build.
- `docs/` — product mockup and attributed example photograph.

### Models and resources

- [Pl@ntNet](https://plantnet.org/), [PlantCLEF 2024 MobileNetV4](https://huggingface.co/PlantNet/mobilenetv4-conv-s-plantclef2024) (Apache-2.0) and [House plant image detection ONNX](https://huggingface.co/onnx-community/house-plant-image-detection-ONNX) (Apache-2.0).
- [NC State Extension Gardener Plant Toolbox](https://plants.ces.ncsu.edu/), [University of Minnesota Extension](https://extension.umn.edu/), [Royal Horticultural Society](https://www.rhs.org.uk/).
- ONNX Runtime Web, Transformers.js and the model authors.

The model and example photograph licenses remain their respective licenses. No credentials, personal account information or client records are included.
