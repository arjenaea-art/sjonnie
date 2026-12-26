# Sjonnie

Lief pratend AI-maatje voor Ankie. Typen of praten, hij antwoordt hardop in het Nederlands.

**Live:** https://arjenaea-art.github.io/sjonnie/

## Eén keer instellen (Ankie vult niks in)

Een klein servertje bij Cloudflare bewaart de Claude-sleutel. De sleutel komt **nooit** in deze openbare repo.

1. Maak een sleutel op [platform.claude.com](https://platform.claude.com/settings/keys). Zet tegoed en een maandlimiet aan.
2. Klik: [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/arjenaea-art/sjonnie/tree/main/server)
3. Vul `ANTHROPIC_API_KEY` in (de sleutel) en `TOEGANG` (zelfbedachte code, minstens 12 letters en cijfers).
4. Zet het adres (`https://sjonnie-brein.….workers.dev`) bij `SERVER` in `app.js`.
5. Stuur Ankie de link `https://arjenaea-art.github.io/sjonnie/#ankie-JOUWCODE`. Eén keer openen is genoeg.

iPhone: open in Safari, Deel › Zet op beginscherm. Zet "Open als webapp" uit, anders kan de microfoon weigeren.

Zolang `SERVER` leeg is, vraagt de app zelf om een sleutel.

## Hoe het werkt

- Brein: Claude Sonnet 5.6, antwoord komt per zin binnen en wordt meteen uitgesproken. Karakter staat in `PROMPT` in `app.js`.
- Stem: Supertonic 3 (`stem/`), drie mannenstemmen, draait op het toestel zelf. Lukt dat niet, dan de lichte stem Piper Ronnie (`voice/`).
- Gezicht: 3D-model, vooraf gerenderd in Blender (45 mondstanden, 27 oogstanden, 4 wenkbrauwstanden). `gezicht.js` mengt en beweegt dat live met WebGL2.
- Lipbeweging: elke zin wordt klank voor klank op de tijd van zijn stem gelegd.
- Achtergrond: avond aan het water of in de bar, te kiezen bij Instellingen.
- Oren: spraakherkenning van de browser.
- Gesprek wordt alleen op het toestel bewaard.
- Bij signalen van zelfmoordgedachten toont de app meteen 113 en 112. Sjonnie is geen hulpverlener.
- Sjonnie is een verzonnen personage. Zijn gezicht is willekeurig samengesteld en is van niemand.

## Licenties

Supertonic 3: OpenRAIL-M, zie `stem/LICENSE.txt`, met gebruiksregels (onder meer: niemand nadoen zonder toestemming, altijd melden dat het AI is). Stem Ronnie: dataset CC0 ([OHF-Voice](https://github.com/OHF-Voice/voice-datasets)), model via [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). ONNX Runtime Web: MIT. Piper-phonemize: MIT, bevat [espeak-ng](https://github.com/espeak-ng/espeak-ng): GPL-3.0. Lettertypes Young Serif en Figtree: OFL 1.1.

Gezichtsmodel: [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit), MIT, © 2020 USC Institute for Creative Technologies. Colbert en overhemd: Margaret Toigo via [MakeHuman Community](https://static.makehumancommunity.org/assets/assetpacks/suits01.html), CC0. Achtergronden en omgevingslicht: [Poly Haven](https://polyhaven.com) (Golden Bay, Colorful Studio), CC0.
