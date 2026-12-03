# AdMaker

AdMaker is a studio for turning a presenter portrait and product photo into a short product reel. **Generate AI video** uses Wan 2.2 on Hugging Face Spaces to generate separate presenter and product footage, and **Export offline storyboard preview** renders a local animated reel. AdMaker combines the footage with multi-language narration, Tesseract OCR product-label scanning, and synchronized captions.

## Run the project

Use Windows with Node.js, Chrome or Edge, and (optionally) Tesseract OCR (`C:\Program Files\Tesseract-OCR\tesseract.exe`). Install dependencies with `npm install`, then run:

```pwsh
npm run dev
```

`npm run dev` starts both the Express API server (`server.js`, using `PORT` from `.env` / `.env.local` or `43175` by default) and the Vite dev server (proxying `/api` to that same port). You can also run them separately with `npm run server` and `npm run dev:client`.

## Key Features

- **Email OTP Sign-In / Sign-Up**: `/api/send-otp` and `/api/verify-otp` load `EMAIL_USER` and `EMAIL_PASS` from `.env` / `.env.local`.
- **Multi-Language Ad Generation**: Default language is English (`en`), with support for 26 languages including Hindi, Spanish, French, German, Arabic, Japanese, Chinese, Bengali, Tamil, Telugu, and more. Use **Generate in All Languages** in Create Ad Studio or check **All languages** in Ad Bot to generate localized scripts across all languages and switch between them.
- **Multi-Language Narration**: Uses installed Windows `System.Speech` voices plus AI Multilingual voices for every supported language.
- **Tesseract OCR Product Scanning**: Uploading a product photo automatically scans visible label text via `/api/ocr/product` using local Tesseract OCR and shares detected product context with Ad Bot.
- **Ad Bot**: Uses `AD_MAKER_SCRIPT_API_KEY` or `GEMINI_API_KEY` from `.env` / `.env.local`, with automatic localized offline fallback if no valid API key is available.

`npm run build` creates the frontend build. `npm run lint` runs Oxlint.
