# Sjonnie

Lief pratend AI-maatje voor Ankie. Typen of praten, hij antwoordt hardop in het Nederlands.

**Live:** https://arjenaea-art.github.io/sjonnie/

## Eén keer instellen

De sleutel komt **nooit** in deze openbare repo. Kies een van twee manieren.

**Snel:** open Sjonnie op het toestel van Ankie, plak bij Instellingen een sleutel van [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) of [Claude](https://platform.claude.com/settings/keys), tik op Klaar. Hij blijft alleen op dat toestel. Zet bij de aanbieder betaling en een maandlimiet aan.

**Met servertje (Ankie vult niks in, werkt op elk toestel):**

1. Klik: [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/arjenaea-art/sjonnie/tree/main/server)
2. Vul `AI_SLEUTEL` in (Gemini of Claude) en `TOEGANG` (zelfbedachte code, minstens 12 letters en cijfers).
3. Zet het adres (`https://sjonnie-brein.….workers.dev`) bij `SERVER` in `app.js`.
4. Stuur Ankie de link `https://arjenaea-art.github.io/sjonnie/#ankie-JOUWCODE`. Eén keer openen is genoeg.

iPhone: open in Safari, Deel › Zet op beginscherm. Zet "Open als webapp" uit, anders kan de microfoon weigeren.

## Hoe het werkt

- Brein: Gemini 3.8 Flash of Claude Sonnet 5.6, afhankelijk van de sleutel. Antwoord komt per zin binnen en wordt meteen uitgesproken. Karakter staat in `PROMPT` in `app.js`.
- Stem: Supertonic 3 (`stem/`), drie mannenstemmen, draait op het toestel zelf. Lukt dat niet, dan de lichte stem Piper Ronnie (`voice/`).
- Gezicht: 3D-model, vooraf gerenderd in Blender (45 mondstanden, 27 oogstanden, 4 wenkbrauwstanden). `gezicht.js` mengt en beweegt dat live met WebGL2.
- De bestanden in `stem/`, `voice/` en `gezicht/beweging.wasm` zijn data in een `.wasm`-jasje (losse sectie `sjonnie`), omdat Claude-artifacts geen `.bin` of `.onnx` doorlaten.
- Lipbeweging: elke zin wordt klank voor klank op de tijd van zijn stem gelegd.
- Achtergrond: avond aan het water of in de bar, te kiezen bij Instellingen.
- Oren: spraakherkenning van de browser.
- Gesprek wordt alleen op het toestel bewaard.
- Bij signalen van zelfmoordgedachten toont de app meteen 113 en 112. Sjonnie is geen hulpverlener.
- Sjonnie is een verzonnen personage. Zijn gezicht is willekeurig samengesteld en is van niemand.

## Licenties

Supertonic 3: OpenRAIL-M, zie `stem/LICENSE.txt`, met gebruiksregels (onder meer: niemand nadoen zonder toestemming, altijd melden dat het AI is). Stem Ronnie: dataset CC0 ([OHF-Voice](https://github.com/OHF-Voice/voice-datasets)), model via [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). ONNX Runtime Web: MIT. Piper-phonemize: MIT, bevat [espeak-ng](https://github.com/espeak-ng/espeak-ng): GPL-3.0. Lettertypes Young Serif en Figtree: OFL 1.1.

Gezichtsmodel: [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit), MIT, © 2020 USC Institute for Creative Technologies. Jas en overhemd (aangepast): Margaret Toigo via [MakeHuman Community](https://static.makehumancommunity.org/assets/assetpacks/suits01.html), CC0. Achtergronden en omgevingslicht: [Poly Haven](https://polyhaven.com) (Golden Bay, Colorful Studio), CC0.
