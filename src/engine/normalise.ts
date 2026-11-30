/** Normalise spelling without discarding words that the dictionary does not recognise. */
function clean(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/\u093c/gu, '')
    .toLowerCase()
    .replace(/[०-९]/gu, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(/[/]/gu, ' by ')
    .replace(/[’']/gu, '')
    .replace(/(?<=\d),(?=\d)/gu, '')
    .replace(/\.(?!\d)|(?<!\d)\./gu, ' ')
    .replace(/[^\p{L}\p{M}\d.\s]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

// Each row maps equivalent spellings to the token (or phrase) before the bar.
const rows = `
haan|हाँ|हां|हो|जी हाँ|जी हां|हाँ जी|हां जी|han|haan ji|ji haan|haanji|yes|yeah|yes please|यस|येस
nahi|नहीं|नही|nahin|जी नहीं|जी नही|नहीं जी|ji nahi|ji nahin|nahi ji|no|nope|no thanks|no thank you|नो
pata nahi|पता नहीं|पता नही|मालूम नहीं|dont know|i dont know|not sure|unsure|yaad nahi|याद नहीं
ek|एक|one
do|दो|two
teen|तीन|three
chaar|चार|four|char
paanch|पाँच|पांच|पाँचों|five|panch
chhe|छह|छः|six
saat|सात|seven
aath|आठ|eight
nau|नौ|nine
das|दस|ten
bees|बीस|twenty
tees|तीस|thirty
chalis|चालीस|forty
pachas|पचास|pachaas|fifty
saath|साठ|sixty
sattar|सत्तर|seventy
assi|अस्सी|eighty
nabbe|नब्बे|ninety
sau|सौ|hundred
hazaar|हजार|हज़ार|hazar|hajaar|thousand|thousands
lakh|लाख|lac|lakhs|lacs
crore|करोड़|crores|karod
cbi|सीबीआई|सी बी आई|c b i
police|पुलिस
ed|ईडी|ई डी
customs|कस्टम|कस्टम्स|custom
trai|ट्राई
court|कोर्ट
cyber crime|साइबर क्राइम
narcotics|नारकोटिक्स
arrest|गिरफ्तार|गिरफ्तारी|giraftar|giraftari|girftar|girftari
warrant|वारंट|वारण्ट
fir|एफआईआर|एफ आई आर
case|केस
jail|जेल
blocked|ब्लॉक|ब्लाक
khata band|खाता बंद
sim band|सिम बंद
digital arrest|डिजिटल अरेस्ट
kisi ko mat batana|किसी को मत बताना|किसी को मत बताइए|किसी को न बताना|kisi ko mat batao
call mat katna|कॉल मत काटना|कॉल मत काटिए|call mat kaatna
stay on video|वीडियो कॉल पर रहो|वीडियो कॉल पर रहने|वीडियो पर रहो|video call par raho|video call par rehne
confidential|गोपनीय|gopniya
paise bhejo|पैसे भेजो|पैसे भेजने को कहा|paise bhejne ko kaha|पैसा भेजो|पैसे भेजिए|send money|send the money|send cash
transfer|ट्रांसफर|ट्रान्सफर
deposit|जमा करो|jama karo
safe account|सेफ अकाउंट
verification amount|वेरिफिकेशन अमाउंट
gift card|गिफ्ट कार्ड
crypto|क्रिप्टो
otp|ओटीपी|ओ टी पी|o t p
pin|पिन
cvv|सीवीवी|सी वी वी
password|पासवर्ड
anydesk|एनीडेस्क|एनी डेस्क|any desk
teamviewer|टीमव्यूअर|टीम व्यूअर
install app|ऐप डाउनलोड|एप डाउनलोड|ऐप डालो|app download|download an app|install an app|install the app
apk|एपीके
screen share|स्क्रीन शेयर|share your screen
abhi|अभी|immediately|right now|तुरंत|तुरन्त|turant
within an hour|एक घंटे में|ek ghante mein
today only|आज ही|aaj hi
last chance|आखिरी मौका|aakhri mauka
unknown number|अनजान नंबर|anjaan number|anjan number
they called me|मुझे फोन आया|मुझे कॉल आया|mujhe phone aaya|mujhe call aaya
whatsapp video call|व्हाट्सऐप वीडियो कॉल|वॉट्सऐप वीडियो कॉल
guaranteed returns|गारंटीड रिटर्न|guaranteed return
trading group|ट्रेडिंग ग्रुप
stock tips|शेयर टिप|शेयर टिप्स|share tips
daily profit|रोज मुनाफा|roz munafa
ipo allotment|आईपीओ अलॉटमेंट
double money|दोगुना पैसा|doguna paisa|double your money
lottery|लॉटरी
prize|इनाम|inaam
you won|जीत गए|jeet gaye
lucky draw|लकी ड्रॉ
kbc|केबीसी
claim fee|क्लेम फीस
accident|एक्सीडेंट|दुर्घटना
hospital|अस्पताल|aspatal
police ne pakda|पुलिस ने पकड़ा
new number|नया नंबर|naya number
dont tell dad|पापा को मत बताना|papa ko mat batana
electricity bill|बिजली बिल|बिजली का बिल|bijli ka bill|bijli bill
gas bill|गैस बिल|गैस
disconnected tonight|आज रात कट जाएगी|aaj raat kat jayegi
call this number|इस नंबर पर कॉल करो|is number par call karo
parcel|पार्सल|पैकेट|पैकेज|कूरियर|कुरियर|डिलीवरी|package|courier|delivery|shipment
fee|शुल्क|फीस|fees|charge|charges
release|छुड़ाने|छुड़ाने|chhudane|chudane|releasing
drugs found|ड्रग्स मिले|drugs mile
fedex|फेडेक्स
kyc|केवाईसी|के वाई सी
update|अपडेट
link|लिंक
i called my bank|मैंने खुद फोन किया|maine khud phone kiya|i called the number on my bank card|i called the number printed on my bank card
i called the old number|पुराने नंबर पर फोन करके पूछ लिया|purane number par phone karke pooch liya
own transaction|खुद के ट्रांजैक्शन|खुद के ट्रांजेक्शन|khud ke transaction|my own transaction|my own payment|my own purchase
money sent|पैसे चले गए|पैसे चले गये|पैसे भेज दिए|पैसे भेज दिये|पैसे भेज दिए हैं|ट्रांसफर हो गए|paise chale gaye|paise bhej diye|transfer ho gaye|i already paid|i already sent money|i sent the money|i sent money|i have sent money|money is gone
before payment|पैसे भेजने से पहले|paise bhejne se pehle|before sending money|before i send money
send it|भेजो|भेजिए|भेज दो|भेज दीजिए|bhejo|bhej do|bhej dijiye|send it|सेंड इट
tell them|बता दो|बता दीजिए|bata do|bata dijiye
leave it|रहने दो|मत बताओ|rehne do|mat batao
repeat|फिर से बोलिए|फिर से बोलिये|phir se boliye|repeat that|say that again
stop|रुकिए|रुकिये|rukiye|stop talking
slower|धीरे बोलिए|धीरे बोलिये|dheere boliye|speak slower
restart|शुरू से|शुरु से|shuru se|start over
`
  .trim()
  .split('\n')

const dictionary = new Map<string, string>()
for (const row of rows) {
  const [target, ...variants] = row.split('|')
  for (const variant of [target, ...variants]) dictionary.set(clean(variant), target)
}
const longest = Math.max(...Array.from(dictionary.keys(), (key) => key.split(' ').length))

export function normalise(input: string): string {
  const words = clean(input).split(' ')
  const result: string[] = []
  for (let i = 0; i < words.length;) {
    let end = Math.min(i + longest, words.length)
    while (end > i + 1 && !dictionary.has(words.slice(i, end).join(' '))) end--
    const phrase = words.slice(i, end).join(' ')
    result.push(dictionary.get(phrase) ?? phrase)
    i = end
  }
  return result.join(' ')
}

export function hasPhrase(text: string, cue: string): boolean {
  return (' ' + text + ' ').includes(' ' + cue + ' ')
}
