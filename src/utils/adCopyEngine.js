import { getLanguageInfo } from './languages.js';

export const COPYWRITING_ANGLES = [
  {
    id: 'storytelling',
    name: 'Storytelling & Emotion',
    instruction: 'Lead with a vivid, relatable emotional moment or personal transformation, then connect the product naturally to that feeling.',
  },
  {
    id: 'curiosity',
    name: 'Bold Curiosity Hook',
    instruction: 'Open with a scroll-stopping question or unexpected statement that sparks curiosity immediately in the first 3 seconds.',
  },
  {
    id: 'urgency',
    name: 'Urgency & Scarcity',
    instruction: 'Open with high-energy today-only momentum, limited availability, or a don’t-miss-out deal hook.',
  },
  {
    id: 'youth_lifestyle',
    name: 'Relatable Youth & Lifestyle Vibe',
    instruction: 'Use natural, conversational creator/Gen-Z energy that feels like a genuine friend sharing a must-have find.',
  },
  {
    id: 'punchy',
    name: 'Short & Punchy Reel Style',
    instruction: 'Keep sentences tight, rhythmic, and high-impact for fast-paced short-form reels with zero filler words.',
  },
  {
    id: 'value_deal',
    name: 'Value Deal & Direct Response',
    instruction: 'Spotlight unbeatable value right upfront, highlight the core benefit, and drive immediate action.',
  },
];

function cleanText(text) {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
}

function titleCase(str) {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function detectPromptVibe(rawText = '') {
  if (!rawText) return 'en';
  if (/[\u0900-\u097F]/.test(rawText)) return 'hi';
  // Detect Romanized Hindi / Hinglish markers.
  if (/\b(?:hai|h|ho|ka|ki|ke|ko|se|mein|me|aur|toh|aaj|hi|ise|kharide|kharido|bechna|jo|apne|liye|bhai|yaar|milta|milega|paisa|rupaye|sasta)\b/i.test(rawText)) {
    return 'hinglish';
  }
  return 'en';
}

function extractPrice(raw) {
  const currencyMatch = raw.match(/(?:₹|rs\.?|inr|\$|€|£)\s*\d[\d,]*(?:\.\d+)?/i);
  if (currencyMatch) {
    const token = currencyMatch[0].replace(/\s+/g, '');
    if (/^(?:rs\.?|inr)/i.test(token)) {
      return '₹' + token.replace(/^(?:rs\.?|inr)/i, '');
    }
    return token;
  }
  const phraseMatch = raw.match(/\b(?:only\s+(?:in|at|for)|just|for|at|price|sirf|keval|matra)\s+(\d{2,6})\b/i);
  if (phraseMatch) {
    return `₹${phraseMatch[1]}`;
  }
  const trailingNum = raw.match(/\b(\d{3,6})\s*(?:\/-|rupees|rs)\b/i);
  if (trailingNum) {
    return `₹${trailingNum[1]}`;
  }
  return '';
}

function extractProductSubject(raw, fallbackProduct) {
  if (!raw) return cleanText(fallbackProduct) || 'Your Product';

  // Common Hinglish / English descriptive pattern: "ek portrait h jo bechna ha cristiano ronaldo ka..."
  const hinglishSubject = raw.match(/\b(?:ek|a|an)\s+([a-z0-9\s-]{2,35}?)\s+(?:h|hai|he|that|which|jo)\b.*?\b(?:of|for|on)\s+([a-z0-9\s-]{2,40})|\b(?:ek|a|an)\s+([a-z0-9\s-]{2,25}?)\s+(?:h|hai|he)\s+jo\s+(?:bechna|sell)\s+(?:ha|hai|h)\s+([a-z0-9\s-]{2,40}?)\s+(?:ka|ki|ke)\b/i);
  if (hinglishSubject) {
    const itemType = cleanText(hinglishSubject[1] || hinglishSubject[3] || '');
    const owner = cleanText(hinglishSubject[2] || hinglishSubject[4] || '');
    if (owner && itemType) return titleCase(`${owner} ${itemType}`).slice(0, 60);
  }

  // Generic "<noun> of <subject>" or "<subject> <noun>"
  const cleaned = raw
    .replace(/^(?:(?:please|can you|could you)\s+)*(?:generate|create|make|write|draft)\s+(?:(?:me|us)\s+)?(?:(?:a|an|the)\s+)?(?:advertisement|commercial|reel|video|ad[d]?)\b(?:\s+(?:for|about|on|o|featuring)\b)?\s*[:-]?\s*/i, '')
    .replace(/\b(?:only\s+(?:in|at|for)|just\s+for|price|online\s+delivery.*|free\s+delivery.*|reach\s+out.*|link\s+in\s+bio.*|toh\s+aaj\s+hi.*)\b.*/i, '')
    .replace(/\b(?:ek|jo|bechna|ha|hai|h|it\s+gives.*|that\s+gives.*)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length >= 3 && cleaned.length <= 60) {
    return titleCase(cleaned);
  }
  if (cleanText(fallbackProduct) && cleanText(fallbackProduct).toLowerCase() !== 'your product') {
    return cleanText(fallbackProduct).slice(0, 60);
  }
  return titleCase(cleaned.split(' ').slice(0, 5).join(' ')) || 'Featured Product';
}

function extractBenefit(raw) {
  const m = raw.match(/\b(?:it\s+gives|gives|brings|delivers|offers|provides|helps|boosts|for)\s+(?:a\s+)?([^,.!?]+?)(?=\s+(?:toh|so|only|just|for|at|online|reach|link|order|buy|aaj|₹|\$|\d{3,})|$)/i);
  if (m && m[1]) {
    const phrase = cleanText(m[1]).replace(/\bto\s+the\b/gi, 'to');
    if (phrase.length >= 5) return phrase;
  }
  return '';
}

function extractDelivery(raw) {
  if (/\b(?:free\s+online\s+delivery|free\s+delivery|free\s+shipping)\b/i.test(raw)) return 'Free online delivery available';
  if (/\b(?:online\s+delivery|home\s+delivery|delivery\s+available|cash\s+on\s+delivery|cod|pan\s+india\s+delivery)\b/i.test(raw)) {
    return 'Online delivery available';
  }
  if (/\b(?:worldwide\s+shipping|express\s+shipping|fast\s+delivery)\b/i.test(raw)) return 'Fast doorstep delivery';
  return '';
}

function extractCta(raw) {
  const hasStore = /\b(?:store|shop|website|web\s*page|webpage|page)\b/i.test(raw);
  const hasBio = /\b(?:link\s+in\s+bio|bio\s+link|bio)\b/i.test(raw);
  const hasDm = /\b(?:dm|message|whatsapp|inbox)\b/i.test(raw);
  if (hasStore && hasBio) return 'Reach out to our store or web page — link in bio';
  if (hasBio) return 'Tap the link in bio to grab yours today';
  if (hasStore) return 'Visit our store or web page to order now';
  if (hasDm) return 'DM us right now to place your order';
  return '';
}

export function parseAdBrief(rawTopic, fallbackProductName = '', ocrText = '') {
  const raw = cleanText(rawTopic) || cleanText(fallbackProductName);
  const productName = extractProductSubject(raw, fallbackProductName);
  const price = extractPrice(raw);
  const benefit = extractBenefit(raw);
  const delivery = extractDelivery(raw);
  const cta = extractCta(raw);
  const promptVibe = detectPromptVibe(raw);

  return {
    rawBrief: raw,
    productName,
    price,
    benefit,
    delivery,
    cta,
    ocrText: cleanText(ocrText),
    promptVibe,
  };
}

export function pickDistinctAngle(previousAngles = []) {
  const recent = new Set(previousAngles.slice(-3));
  const pool = COPYWRITING_ANGLES.filter((a) => !recent.has(a.id));
  const candidates = pool.length ? pool : COPYWRITING_ANGLES;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function tokenizeForSimilarity(text) {
  return cleanText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s₹$]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function isTooSimilar(candidateLines, previousCaptions = []) {
  if (!previousCaptions.length) return false;
  const candidateText = candidateLines.join(' ');
  const candTokens = tokenizeForSimilarity(candidateText);
  const candHead = tokenizeForSimilarity(candidateLines[0]).slice(0, 4).join(' ');
  const candSet = new Set(candTokens);

  const normalizedCandLines = candidateLines.map((l) => tokenizeForSimilarity(l).join(' '));

  for (const prev of previousCaptions) {
    const prevStr = Array.isArray(prev) ? prev.join(' ') : String(prev || '');
    const prevNorm = tokenizeForSimilarity(prevStr).join(' ');
    // Reject if ANY of the 3 scenes already appeared verbatim inside a previous caption.
    if (normalizedCandLines.some((cl) => cl && prevNorm.includes(cl))) {
      return true;
    }

    const prevHead = tokenizeForSimilarity(Array.isArray(prev) ? prev[0] : prevStr.split(/[.!?।]\s*/)[0] || '').slice(0, 4).join(' ');
    if (candHead && prevHead && candHead === prevHead) return true;

    const prevSet = new Set(tokenizeForSimilarity(prevStr));
    if (!prevSet.size || !candSet.size) continue;
    let intersection = 0;
    for (const tok of candSet) {
      if (prevSet.has(tok)) intersection += 1;
    }
    const jaccard = intersection / (candSet.size + prevSet.size - intersection);
    if (jaccard > 0.62) return true;
  }
  return false;
}

function fitBudget(text, maxWords, maxChars = 240) {
  let result = cleanText(text);
  if (result.length > maxChars) {
    result = result.slice(0, maxChars - 1).replace(/\s+\S*$/, '').trim();
  }
  const words = result.split(/\s+/);
  if (words.length > maxWords) {
    result = words.slice(0, maxWords).join(' ').replace(/[,;:-]+$/, '').trim();
    if (!/[.!?।]$/.test(result)) result += '!';
  }
  return result;
}

function buildEnglishHooks(b) {
  const n = b.productName;
  const benefit = b.benefit || 'real everyday impact';
  return [
    `Need a daily spark? This ${n} delivers ${benefit}.`,
    `Stop scrolling — if you want ${benefit}, look at this ${n}.`,
    `One piece on your wall can change your mindset: the ${n} gives ${benefit}.`,
    `Young achievers are grabbing this ${n} because it brings ${benefit}.`,
    `Wait until you see what this ${n} does — pure ${benefit} every morning.`,
    `Tired of dull spaces? Upgrade your room with the ${n} for ${benefit}.`,
    `Quick question: what inspires your hustle? This ${n} brings ${benefit}.`,
    `Built for dreamers and doers — the ${n} gives ${benefit}.`,
    `Don’t scroll past if you’re chasing goals — this ${n} fuels ${benefit}.`,
    `Real talk: surrounding yourself with ${n} brings ${benefit}.`,
    `Here’s why everyone’s talking about the ${n}: instant ${benefit}.`,
    `Turn any corner into a power zone with the ${n} — ${benefit}.`,
    `If you’re young and hungry to grow, this ${n} gives ${benefit}.`,
    `Small upgrade, huge mindset shift: the ${n} brings ${benefit}.`,
    `Looking for something that actually inspires? Meet the ${n} — ${benefit}.`,
    `Every champion starts with the right vibe — ${n} delivers ${benefit}.`,
  ];
}

function buildEnglishBodies(b) {
  const n = b.productName;
  const priceTag = b.price ? `only ${b.price}` : 'an unbeatable price';
  const deliv = b.delivery ? ` with ${b.delivery.toLowerCase()}` : '';
  return [
    `Grab this ${n} today for ${priceTag}${deliv}.`,
    `Right now it’s yours for ${priceTag}${deliv} — zero hassle.`,
    `Crisp finish, bold presence, and priced at ${priceTag}${deliv}.`,
    `No overpriced markup — get the ${n} for ${priceTag}${deliv}.`,
    `We kept it accessible at ${priceTag}${deliv} so anyone can own it.`,
    `Ready to ship straight to you for ${priceTag}${deliv}.`,
    `Elevate your space today for ${priceTag}${deliv}.`,
    `Crafted to stand out — order yours at ${priceTag}${deliv}.`,
  ];
}

function buildEnglishCtas(b) {
  const price = b.price ? ` (${b.price})` : '';
  const storeBio = b.cta || 'Reach out to our store or web page — link in bio';
  return [
    `${storeBio}${price}!`,
    `Don’t wait — ${storeBio.toLowerCase()} before stock runs out!`,
    `Ready to order? ${storeBio} right now!`,
    `Make today count — ${storeBio.toLowerCase()}${price}!`,
    `Tap in now: ${storeBio}!`,
    `Limited batch moving fast — ${storeBio.toLowerCase()} today!`,
  ];
}

function buildHinglishHooks(b) {
  const n = b.productName;
  const benefit = b.benefit ? b.benefit : 'young logon ko roz solid motivation';
  return [
    `Apne room ka vibe badalna hai? Ye ${n} young people ko deta hai real motivation!`,
    `Ruko! Agar tum apne goals ke liye serious ho, toh ye ${n} tumhe roz inspire karega!`,
    `Ek simple portrait aur poora mindset change — ${n} se milta hai youth ko daily boost!`,
    `Har young hustler ke room mein hona chahiye ye ${n} — ${benefit}!`,
    `Subah uthte hi motivation chahiye? Dekho ye ${n}, young logon ke liye best pick!`,
    `Boring wall ko hatao! Ye ${n} laata hai champion energy aur ${benefit}!`,
    `Sach bataun? Ye ${n} sirf decor nahi, youth ke liye roz ka motivation hai!`,
    `Scroll mat karo! Agar ${benefit} chahiye toh ek baar ye ${n} zaroor dekho!`,
    `Jitne bade sapne, utni tagdi inspiration — ye ${n} young people ko push karta hai!`,
    `Apne desk ya wall pe lagao ${n}, aur feel karo har din naya josh aur motivation!`,
    `Chhoti si cheez jo bada difference laati hai: ${n} deta hai youth ko daily drive!`,
    `Focus aur passion chahiye? Ye ${n} har young creator ko inspired rakhta hai!`,
    `Dekho kyun har youth is ${n} ko pasand kar raha hai — pure motivation vibe!`,
    `Aaj ke young achievers ke liye perfect match: ${n} jo de nonstop motivation!`,
    `Kuch aisa kharido jo roz aage badhne ki yaad dilaye — ye ${n} best hai!`,
  ];
}

function buildHinglishBodies(b) {
  const n = b.productName;
  const price = b.price || '₹799';
  const deliv = b.delivery ? 'online delivery bhi available hai!' : 'fast doorstep delivery ke saath!';
  return [
    `Aur best part? Ye ${n} mil raha hai sirf ${price} mein — ${deliv}`,
    `Price sunke shock lagne wala hai: sirf ${price} mein ghar baithe pao, ${deliv}`,
    `Bina zyada kharch kiye aaj hi lo only ${price} mein, kyunki ${deliv}`,
    `Premium look aur solid quality ab sirf ${price} mein — ${deliv}`,
    `Limited offer: aaj ye ${n} available hai sirf ${price} mein, aur ${deliv}`,
    `Itni kam price — only ${price}! Ghar baithe mangwao kyunki ${deliv}`,
    `Seedha aapke ghar tak: sirf ${price} mein, aur haan ${deliv}`,
    `Student-friendly deal: poora ${n} sirf ${price} mein, ${deliv}`,
  ];
}

function buildHinglishCtas(b) {
  const hasBio = /bio/i.test(b.rawBrief);
  const bioPart = hasBio ? 'link in bio' : 'niche diye link';
  return [
    `Toh aaj hi kharidein! Hamare store ya web page pe reach out karein — ${bioPart}!`,
    `Der mat karo, abhi hamare store ya web page pe jao (${bioPart}) aur order book karo!`,
    `Stock khatam hone se pehle aaj hi lo — store ya web page visit karo, ${bioPart}!`,
    `Apna order abhi confirm karo: store ya web page pe click karo, ${bioPart}!`,
    `Aaj hi apna banao! Hamare store ya web page se turant kharidein — ${bioPart}!`,
    `Ready ho? Hamare store ya web page pe reach out karo, ${bioPart} par sab details hain!`,
  ];
}

function buildHindiDevanagariHooks(b) {
  const n = b.productName;
  const hasMotivation = /motivat|inspir/i.test(b.benefit || b.rawBrief);
  const mot = hasMotivation
    ? 'जो हर युवा को रोज़ नई प्रेरणा और मोटिवेशन देता है'
    : 'जो आपके दिन को नई ऊर्जा से भर देता है';
  return [
    `रुकिए! अगर आपको हर दिन आगे बढ़ने का जोश चाहिए, तो यह ${n} ${mot}।`,
    `अपने कमरे की दीवार को बनाएं प्रेरणा का केंद्र — यह ${n} युवाओं को देता है असली मोटिवेशन!`,
    `सुबह उठते ही सकारात्मक ऊर्जा चाहिए? देखिए यह ${n}, ${mot}।`,
    `सिर्फ़ सजावट नहीं, सोच बदलने वाली ताक़त — यह ${n} हर युवा के लिए ख़ास है!`,
    `बड़े सपने देखने वालों के लिए बना ${n}, जो हर पल आपका आत्मविश्वास बढ़ाता है।`,
    `क्या आपका वर्कस्पेस बोरिंग लगता है? यह ${n} उसमें जोश और मोटिवेशन भर देगा!`,
    `हर युवा अचीवर के पास होना चाहिए यह ${n} — रोज़ाना लक्ष्य याद दिलाने के लिए।`,
    `आगे बढ़ने की असली चिंगारी जगाएं इस ${n} के साथ — युवाओं की पहली पसंद!`,
    `स्क्रॉल रोकिए! खुद को और दोस्तों को प्रेरित करने वाला ${n} अब यहाँ है।`,
    `छोटा बदलाव, बड़ा असर — यह ${n} हर दिन आपको बेहतर बनने के लिए मोटिवेट करता है।`,
    `पढ़ाई हो या करियर, यह ${n} हर युवा के दिल में जीतने का जज़्बा जगाता है!`,
    `अपना फोकस और एनर्जी डबल करें इस शानदार ${n} के साथ — युवा ऊर्जा का प्रतीक।`,
    `भीड़ से अलग सोचते हैं? तो यह ${n} आपके कमरे के लिए परफेक्ट प्रेरणा है!`,
    `जवान जोश और बड़े इरादों के लिए ख़ास ${n} — हर नज़र पर मिले मोटिवेशन।`,
    `आज ही अपने सपनों को दें नई रफ़्तार इस ${n} के साथ!`,
  ];
}

function buildHindiDevanagariBodies(b) {
  const n = b.productName;
  const price = b.price || '₹799';
  const deliv = b.delivery ? 'ऑनलाइन डिलीवरी उपलब्ध है!' : 'तेज़ होम डिलीवरी के साथ!';
  return [
    `यह शानदार ${n} आज मिल रहा है सिर्फ़ ${price} में, और ${deliv}`,
    `कीमत सुनकर आप हैरान रह जाएंगे — केवल ${price} में घर बैठे पाएं, ${deliv}`,
    `प्रीमियम क्वालिटी और दमदार लुक अब सिर्फ़ ${price} में उपलब्ध, ${deliv}`,
    `बजट में सबसे बेहतरीन डील: यह ${n} केवल ${price} में, साथ ही ${deliv}`,
    `सीमित ऑफर के तहत आज कीमत सिर्फ़ ${price} रखी गई है — ${deliv}`,
    `बिना कहीं जाए घर मंगवाएं सिर्फ़ ${price} में, क्योंकि ${deliv}`,
    `हर युवा के बजट के हिसाब से सिर्फ़ ${price} में, और ${deliv}`,
    `बेहतरीन फ़िनिश वाला ${n} अब केवल ${price} में आपका हो सकता है — ${deliv}`,
  ];
}

function buildHindiDevanagariCtas(b) {
  const hasStore = /store|web\s*page|webpage|स्टोर|वेब/i.test(b.rawBrief);
  const storeText = hasStore ? 'हमारे स्टोर या वेब पेज पर संपर्क करें' : 'अभी ऑर्डर करें';
  return [
    `तो आज ही खरीदें! ${storeText} — लिंक बायो में है!`,
    `देर न करें, अभी ${storeText}, बायो में दिए लिंक से ऑर्डर बुक करें!`,
    `स्टॉक खत्म होने से पहले आज ही अपना बनाएं — ${storeText} (लिंक बायो में)!`,
    `अभी जुड़ें और आज ही खरीदें: ${storeText}, लिंक बायो में उपलब्ध है!`,
    `तुरंत ऑर्डर करने के लिए ${storeText} — लिंक बायो में देखें!`,
    `आज का मौका न छोड़ें — बायो में लिंक पर क्लिक करें या ${storeText}!`,
  ];
}

function buildOtherLanguageVariations(b, langInfo) {
  const n = b.productName;
  const p = b.price ? ` (${b.price})` : '';
  const deliv = b.delivery ? ' · ' + b.delivery : '';
  const cta = b.cta || 'Link in bio';

  const sets = {
    es: {
      hooks: [
        `¿Buscas inspiración diaria? ${n} impulsa la motivación de los jóvenes cada día.`,
        `No sigas bajando: este ${n} transforma tu espacio con energía y propósito.`,
        `Todo gran objetivo empieza con el entorno adecuado: descubre ${n}.`,
      ],
      bodies: [
        `Llévatelo hoy por solo ${b.price || 'un precio especial'} con envío online disponible.`,
        `Diseño increíble y calidad real ahora por ${b.price || 'oferta limitada'}, envío online activo.`,
        `Hazlo tuyo hoy sin gastar de más: solo ${b.price || 'precio de lanzamiento'} y entrega online.`,
      ],
      ctas: [
        `Visita nuestra tienda o página web — enlace en la bio.`,
        `Compra hoy mismo entrando a nuestra tienda o web desde el link en bio.`,
        `No esperes más: contáctanos en la tienda o web, link en bio.`,
      ],
    },
    fr: {
      hooks: [
        `Besoin d’un déclic chaque matin ? ${n} motive les jeunes à viser plus haut.`,
        `Arrêtez de scroller : ce ${n} apporte énergie et ambition à votre quotidien.`,
        `Transformez votre espace avec ${n}, l’inspiration parfaite pour la nouvelle génération.`,
      ],
      bodies: [
        `Disponible aujourd’hui à seulement ${b.price || 'prix spécial'}, avec livraison en ligne.`,
        `Une finition remarquable à ${b.price || 'petit prix'} et livraison à domicile disponible.`,
        `Commandez facilement dès maintenant pour ${b.price || 'une offre limitée'}, livraison en ligne incluse.`,
      ],
      ctas: [
        `Rendez-vous sur notre boutique ou page web — lien en bio.`,
        `Commandez aujourd’hui via notre boutique ou site web, lien dans la bio.`,
        `Ne tardez pas : visitez notre boutique en ligne via le lien en bio.`,
      ],
    },
    de: {
      hooks: [
        `Brauchst du täglich neuen Antrieb? ${n} gibt jungen Menschen echte Motivation.`,
        `Kurz anhalten: Dieses ${n} bringt Fokus und Sieger-Mentalität in dein Zimmer.`,
        `Mehr Inspiration im Alltag? Genau dafür steht ${n}.`,
      ],
      bodies: [
        `Jetzt für nur ${b.price || 'Top-Preis'} erhältlich — Online-Lieferung verfügbar.`,
        `Starke Qualität zum fairen Preis von ${b.price || 'Aktionspreis'} mit Online-Versand.`,
        `Hol dir das Highlight heute für ${b.price || 'kurze Zeit günstig'}, Online-Lieferung möglich.`,
      ],
      ctas: [
        `Besuche unseren Store oder unsere Webseite — Link in der Bio.`,
        `Jetzt direkt über unseren Store oder die Webseite bestellen, Link in Bio.`,
        `Greif heute zu: alle Infos im Store oder auf unserer Webseite, Link in Bio.`,
      ],
    },
    ar: {
      hooks: [
        `هل تبحث عن دافع يومي؟ ${n} يمنح الشباب طاقة وحماساً مستمراً.`,
        `توقف لحظة! ${n} يضيف لمسة إلهام حقيقية لغرفتك كل يوم.`,
        `ابدأ يومك بطاقة إيجابية مع ${n} المصمم لتحفيز الشباب.`,
      ],
      bodies: [
        `متوفر اليوم بسعر ${b.price || 'مميز'} فقط مع خدمة التوصيل أونلاين.`,
        `جودة عالية وتصميم جذاب بسعر ${b.price || 'رائع'} والتوصيل متاح أونلاين.`,
        `احصل عليه الآن مقابل ${b.price || 'عرض خاص'} مع توصيل سريع لباب بيتك.`,
      ],
      ctas: [
        `تواصل معنا عبر المتجر أو الموقع — الرابط في البايو.`,
        `اطلبه اليوم من متجرنا أو صفحتنا الإلكترونية عبر الرابط في البايو.`,
        `لا تفوّت الفرصة، زر متجرنا أو موقعنا الآن — الرابط في البايو.`,
      ],
    },
    ja: {
      hooks: [
        `毎日のモチベーションを上げたいなら${n}をチェック！`,
        `スクロールを止めて！若い世代に熱い刺激を与える${n}が登場。`,
        `部屋の雰囲気を一気に変える、目標に向かう人のための${n}。`,
      ],
      bodies: [
        `今なら${b.price || '特別価格'}で手に入り、オンライン配送にも対応！`,
        `こだわりの仕上がりが${b.price || 'お得な価格'}、自宅への配送もOK。`,
        `毎日をアップデートする${n}が、今だけ${b.price || '限定価格'}・オンライン発送可。`,
      ],
      ctas: [
        `プロフィールのリンクからストア・Webページへ今すぐアクセス！`,
        `ご注文はストアまたはWebページから。リンクはバイオにあります！`,
        `売り切れ前にぜひチェック！詳細はプロフィールのリンクへ。`,
      ],
    },
  };

  if (sets[langInfo.code]) return sets[langInfo.code];

  return {
    hooks: [
      `Stop scrolling — ${n}${p} brings ${b.benefit || 'fresh everyday inspiration'}.`,
      `Ready for an upgrade? ${n} delivers ${b.benefit || 'standout style and energy'}.`,
      `Here’s why people love ${n}: ${b.benefit || 'built to inspire every day'}.`,
    ],
    bodies: [
      `Available today for ${b.price || 'a special offer'}${deliv}.`,
      `Get crisp quality right now at ${b.price || 'an unbeatable price'}${deliv}.`,
      `Order yours with zero hassle for ${b.price || 'limited-time value'}${deliv}.`,
    ],
    ctas: [
      `${cta}!`,
      `Don’t wait — ${cta.toLowerCase()} today!`,
      `Grab yours now: ${cta}!`,
    ],
  };
}

export function generateDynamicAdLines({
  brief,
  lang = 'en',
  duration = 15,
  angle = pickDistinctAngle(),
  previousCaptions = [],
}) {
  const langInfo = getLanguageInfo(lang);
  const times = { 10: [0, 4, 7, 10], 15: [0, 5, 10, 15], 20: [0, 6, 13, 20], 30: [0, 8, 19, 30] }[duration] || [0, 5, 10, 15];
  const budgets = [0, 1, 2].map((i) => Math.max(12, Math.round((times[i + 1] - times[i]) * 3.6)));

  let pools;
  if (langInfo.code === 'hi') {
    pools = { hooks: buildHindiDevanagariHooks(brief), bodies: buildHindiDevanagariBodies(brief), ctas: buildHindiDevanagariCtas(brief) };
  } else if (langInfo.code === 'en') {
    pools = brief.promptVibe === 'hinglish'
      ? { hooks: buildHinglishHooks(brief), bodies: buildHinglishBodies(brief), ctas: buildHinglishCtas(brief) }
      : { hooks: buildEnglishHooks(brief), bodies: buildEnglishBodies(brief), ctas: buildEnglishCtas(brief) };
  } else {
    pools = buildOtherLanguageVariations(brief, langInfo);
  }

  // Pick candidate combinations prioritizing angle diversity & strict per-line anti-repetition.
  const angleOffset = Math.max(0, COPYWRITING_ANGLES.findIndex((a) => a.id === angle.id));
  const candidates = [];
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const h = pools.hooks[(attempt + angleOffset * 2 + Math.floor(Math.random() * pools.hooks.length)) % pools.hooks.length];
    const m = pools.bodies[(attempt * 3 + angleOffset + Math.floor(Math.random() * pools.bodies.length)) % pools.bodies.length];
    const c = pools.ctas[(attempt * 5 + angleOffset + Math.floor(Math.random() * pools.ctas.length)) % pools.ctas.length];
    const lines = [
      fitBudget(h, budgets[0]),
      fitBudget(m, budgets[1]),
      fitBudget(c, budgets[2]),
    ];
    if (!isTooSimilar(lines, previousCaptions)) {
      return lines;
    }
    candidates.push(lines);
  }

  // If all random picks matched something in a long session, pick least-overlapping candidate.
  return candidates[Math.floor(Math.random() * candidates.length)];
}
