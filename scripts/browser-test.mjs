import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { chromium } from 'playwright'
import { hi } from '../src/i18n/hi.ts'
import { en } from '../src/i18n/en.ts'

// Serve the actual production files, including the generated offline worker.
const root = resolve('dist'),
  types = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
  }
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname
  const file = resolve(root, '.' + (['/', '/family'].includes(pathname) ? '/index.html' : pathname))
  if (!file.startsWith(root + sep)) {
    res.writeHead(403).end()
    return
  }
  try {
    const data = await readFile(file)
    res
      .writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
      .end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
let browser
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.RUKO_CHROME || undefined,
  })
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  })
  await ctx.addInitScript(() => {
    window.__spoken = []
    window.__opened = []
    window.__busy = false
    window.__overlap = false
    window.__micStarts = 0
    // Keep the user's system clipboard untouched in both local and deployed checks.
    if (navigator.clipboard)
      Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true,
        value: async (value) => {
          window.__copied = value
        },
      })
    class S {
      constructor(text) {
        this.text = text
      }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: S, configurable: true })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [],
        speak: (u) => {
          window.__busy = true
          window.__spoken.push(u.text)
          window.__utterance = u
          setTimeout(() => {
            if (window.__utterance === u) {
              window.__busy = false
              u.onend?.()
            }
          }, window.__speechDelay ?? 12)
        },
        cancel: () => {
          window.__busy = false
          window.__utterance = null
        },
      },
      configurable: true,
    })
    class R {
      start() {
        window.__micStarts++
        window.__rec = this
        if (window.__busy) window.__overlap = true
        this.onstart?.()
      }
      abort() {
        if (window.__rec === this) window.__rec = null
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: R, configurable: true })
    window.open = (url) => {
      window.__opened.push(url)
      return null
    }
  })
  const page = await ctx.newPage(),
    errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(7000)
  const url = process.env.RUKO_TEST_URL || 'http://127.0.0.1:' + server.address().port
  await page.goto(url, { waitUntil: 'networkidle' })
  // An installation upgraded from v1 starts with its previously saved guardian.
  await page.evaluate(() =>
    localStorage.setItem(
      'ruko.contact.v1',
      JSON.stringify({ name: 'Legacy aunt', relation: 'Aunt', number: '+919000000007' }),
    ),
  )
  const button = (name) => page.getByRole('button', { name, exact: true })
  const present = async (locator) => {
    await locator.first().waitFor({ state: 'visible' })
  }
  const home = async () => {
    await button(hi.home).first().click()
    await present(button(hi.speak))
  }
  const sample = async (i) => {
    await page.locator('.sample-toggle').click()
    await button(hi.sampleNames[i]).click()
  }
  const questions = async (n) => {
    for (let i = 0; i < n; i++) {
      await present(page.locator('.step-count'))
      await button(hi.unknown).click()
    }
  }
  const recReady = () => page.waitForFunction(() => !!window.__rec)
  const recError = async (error) => {
    await page.waitForFunction((e) => {
      const rec = window.__rec
      if (!rec?.onerror) return false
      window.__rec = null
      rec.onerror({ error: e })
      return true
    }, error)
  }
  const source = async (text, confidence = 0.99) => {
    await page.waitForFunction(
      ([t, c]) => {
        const rec = window.__rec
        if (!rec?.onresult) return false
        window.__rec = null
        rec.onresult({
          results: [{ isFinal: true, 0: { transcript: t, confidence: c } }],
        })
        return true
      },
      [text, confidence],
    )
  }
  const checkVerdict = async (level, q) => {
    await present(page.getByText(hi.offer, { exact: true }))
    assert.equal(await page.locator('.risk').innerText(), hi.levels[level])
    await button(hi.why).click()
    await present(page.getByText(hi.asked + ' · ' + q + '/3', { exact: true }))
    const log = await page.locator('dialog').innerText()
    await button(hi.hide).click()
    return log
  }
  const shot = async (name) => {
    if (process.env.RUKO_SHOTS) {
      await mkdir(process.env.RUKO_SHOTS, { recursive: true })
      await page.screenshot({ path: join(process.env.RUKO_SHOTS, name + '.png'), fullPage: true })
    }
  }
  await shot('home-mobile')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await shot('home-desktop')
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [i, level, q] of [
    [0, 'HIGH', 0],
    [1, 'HIGH', 0],
    [2, 'HIGH', 0],
    [3, 'MEDIUM', 3],
    [4, 'LOW', 3],
  ]) {
    await sample(i)
    await questions(q)
    const log = await checkVerdict(level, q)
    if (i === 1) assert.ok(log.includes(hi.override))
    if (i === 4) assert.ok(!(await page.locator('.verdict-summary').innerText()).includes('सुरक्षित'))
    if (i === 0) await shot('verdict-mobile')
    console.log('PASS acceptance ' + (i + 1) + ' · ' + level + ' · ' + q + ' follow-ups')
    await home()
  }
  await sample(5)
  for (let i = 0; i < 5; i++) await button(hi.sampleAnswers[i]).first().click()
  await present(page.getByRole('heading', { name: hi.report }))
  assert.equal(await page.locator('.report dd').count(), 5)
  assert.equal(await page.locator('.report dd').first().innerText(), '₹50,000')
  assert.equal(
    await page.getByRole('link', { name: hi.portal }).getAttribute('href'),
    'https://cybercrime.gov.in/',
  )
  await shot('helpline-mobile')
  console.log('PASS acceptance 6 · complete report card')
  await home()
  await button(hi.speak).click()
  await recError('no-speech')
  await recError('no-speech')
  await present(page.getByRole('textbox'))
  await home()
  await button(hi.speak).click()
  await recError('not-allowed')
  await button(hi.manual).click()
  await recError('not-allowed')
  await present(page.getByText(hi.faults.blocked, { exact: true }))
  console.log('PASS acceptance 7 · silence, keyboard and permission recovery')
  await home()
  const roman = [
    'Mujhe CBI se call aaya, giraftari ka warrant hai, video call par rehne ko kaha, paise bhejo',
    'Bank se phone aaya, OTP maang rahe hain',
    'Bete ka naya number, accident hua, paise bhejo, papa ko mat batana',
    'Koi bol raha tha bijli ka bill baki hai',
    'Bank ne mere khud ke transaction ka OTP bheja',
    'Paise chale gaye',
  ]
  for (const [i, text] of roman.entries()) {
    await button(hi.speak).click()
    await recReady()
    await button(hi.useText).click()
    await page.getByRole('textbox').fill(text)
    await button(hi.submit).click()
    if (i === 5) await present(page.getByText(hi.prompts[0], { exact: true }))
    else {
      const q = i < 3 ? 0 : 3
      await questions(q)
      await checkVerdict(i < 3 ? 'HIGH' : i === 3 ? 'MEDIUM' : 'LOW', q)
    }
    await home()
  }
  console.log('PASS acceptance 8 · all six Roman inputs through keyboard')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await ctx.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await present(page.getByText(hi.offline, { exact: true }))
  await sample(0)
  await checkVerdict('HIGH', 0)
  await ctx.setOffline(false)
  await home()
  console.log('PASS acceptance 9 · offline reload, banner and high verdict')
  await page.locator('.sample-toggle').click()
  assert.equal(await page.locator('#samples button').count(), 6)
  console.log('PASS acceptance 10 · six labelled sample paths')
  await button(hi.family).click()
  const memberRows = page.locator('.member-list li')
  await present(memberRows.filter({ hasText: 'Legacy aunt' }))
  assert.equal(await page.evaluate(() => localStorage.getItem('ruko.contact.v1')), null)
  await button(hi.editMember + ' Legacy aunt').click()
  await page.getByLabel(hi.name).fill('Test contact')
  await page.getByLabel(hi.number).fill('+919000000001')
  await page.getByLabel(hi.relationship).fill('Family')
  await button(hi.save).click()
  await present(page.getByText(hi.saved, { exact: true }))
  await page.reload()
  await present(memberRows.filter({ hasText: 'Test contact' }))
  await home()
  await button(hi.speak).click()
  await source('OTP 123456', 0.7)
  await present(page.getByText(hi.confirmDetail.replace('{detail}', 'OTP 123456'), { exact: true }))
  await source('जी हाँ')
  await present(page.getByText(hi.offer, { exact: true }))
  await source('यस')
  const confirmFor = (name, suffix) =>
    hi.confirm.replace('{name}', name).replace('{last4}', suffix.split('').join(' '))
  await present(page.getByText(confirmFor('Test contact', '0001'), { exact: true }))
  await present(page.getByText(hi.listenSend, { exact: true }))
  assert.equal(await page.evaluate(() => localStorage.getItem('ruko.alerts.v1')), null)
  await source('हाँ भेज दो')
  await present(page.getByRole('link', { name: hi.openDraft }))
  const opened = await page.evaluate(() => window.__opened)
  assert.equal(opened.length, 1)
  assert.ok(opened[0].startsWith('https://wa.me/919000000001?text='))
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ruko.alerts.v1')))
  assert.equal(saved.length, 1)
  assert.ok(!saved[0].text.includes('123456'))
  assert.equal(saved[0].recipient, 'Test contact')
  await home()
  // Choosing the keyboard for the story must not silence the following family question.
  await button(hi.speak).click()
  await recReady()
  await button(hi.useText).click()
  await page.getByRole('textbox').fill('OTP')
  await button(hi.submit).click()
  await present(page.getByText(hi.offer, { exact: true }))
  await present(page.getByText(hi.listenChoice, { exact: true }))
  await source('नो')
  await present(page.getByText(hi.done, { exact: true }))
  assert.equal(await page.evaluate(() => window.__opened.length), 1)
  await home()
  // Previously granted voice access also works on scripted choice screens.
  await ctx.grantPermissions(['microphone'], { origin: new URL(url).origin })
  await sample(3)
  await present(button(hi.unknown))
  await source('पता नहीं')
  await source('no')
  await source('जी नहीं')
  await present(page.getByText(hi.offer, { exact: true }))
  await recError('audio-capture')
  await present(page.getByText(hi.faults.microphone, { exact: true }))
  await present(button(hi.no))
  await button(hi.manual).click()
  await source('नहीं')
  await present(page.getByText(hi.done, { exact: true }))
  await home()
  await sample(5)
  for (const reply of ['पाँच हज़ार', 'कल', 'UPI', 'पता नहीं', 'पता नहीं']) await source(reply)
  await present(page.getByRole('heading', { name: hi.report }))
  assert.equal(await page.locator('.report dd').first().innerText(), '₹5,000')
  await home()
  await button(hi.changeLang).click()
  await present(button(en.speak))
  await button(en.speak).click()
  await source('before I send money')
  await source('Trading group fifty thousand')
  await present(page.getByText(en.offer, { exact: true }))
  assert.equal(await page.locator('.risk').innerText(), en.levels.HIGH)
  await source('No')
  await present(page.getByText(en.done, { exact: true }))
  assert.equal(await page.evaluate(() => window.__overlap), false)
  assert.deepEqual(errors, [])
  console.log(
    'PASS family consent, redacted summary, exact WhatsApp destination, confidence check, English voice prompts and prepayment',
  )
  console.log(
    'PASS spoken selections in Hindi, Hinglish and English, including after typing, in samples, and after a mic fault',
  )
  // Add a second person, reject a duplicate, and use the saved directory offline.
  await button(en.family).click()
  await button(en.addMember).click()
  await page.getByLabel(en.name).fill('Asha')
  await page.getByLabel(en.relationship).fill('Daughter')
  await page.getByLabel(en.number).fill('+919000000001')
  await button(en.save).click()
  await present(page.getByText(en.duplicateNumber, { exact: true }))
  await page.getByLabel(en.number).fill('+919000000002')
  await button(en.save).click()
  await present(memberRows.filter({ hasText: 'Asha' }))
  assert.equal(await memberRows.count(), 2)
  await shot('family-directory-mobile')
  await ctx.setOffline(true)
  await page.reload()
  await present(memberRows.filter({ hasText: 'Asha' }))
  assert.equal(await memberRows.count(), 2)
  await ctx.setOffline(false)
  await home()
  await sample(1)
  await source('yes')
  await present(page.locator('.recipient-list'))
  await source('नंबर दो')
  await present(page.getByText(confirmFor('Asha', '0002'), { exact: true }))
  const secondTab = await ctx.newPage()
  await secondTab.goto(url + '/family')
  const otherButton = (name) => secondTab.getByRole('button', { name, exact: true })
  await otherButton(hi.editMember + ' Asha').click()
  await secondTab.getByLabel(hi.number).fill('+919000000009')
  await otherButton(hi.save).click()
  await present(secondTab.getByText(hi.saved, { exact: true }))
  const before = await page.evaluate(() => window.__opened.length)
  await source('हाँ भेजो')
  await present(page.locator('.recipient-list'))
  assert.equal(await page.evaluate(() => window.__opened.length), before)
  await page.locator('.recipient-list button').filter({ hasText: 'Asha' }).click()
  await present(page.getByText(confirmFor('Asha', '0009'), { exact: true }))
  await source('हाँ भेजो')
  await present(page.getByRole('link', { name: hi.openDraft }))
  assert.ok(
    (await page.evaluate(() => window.__opened.at(-1))).startsWith(
      'https://wa.me/919000000009?text=',
    ),
  )
  // A stale editor cannot overwrite a change saved by another tab.
  await button(hi.family).click()
  await button(hi.editMember + ' Asha').click()
  await otherButton(hi.editMember + ' Asha').click()
  await secondTab.getByLabel(hi.relationship).fill('Sister')
  await otherButton(hi.save).click()
  await present(secondTab.getByText(hi.saved, { exact: true }))
  await page.getByLabel(hi.name).fill('Stale edit')
  await button(hi.save).click()
  await present(page.getByText(hi.memberChanged, { exact: true }))
  await button(hi.cancel).click()
  await button(hi.removeMember + ' Asha').click()
  await button(hi.cancel).click()
  assert.equal(await memberRows.count(), 2)
  await button(hi.removeMember + ' Asha').click()
  await page.getByRole('dialog').getByRole('button', { name: hi.removeMember, exact: true }).click()
  await present(page.getByText(hi.removed, { exact: true }))
  assert.equal(await memberRows.count(), 1)
  await button(hi.alertsTab).click()
  await present(page.getByText(hi.toMember.replace('{name}', 'Asha'), { exact: true }))
  await secondTab.close()
  await home()
  await button(hi.speak).click()
  await source('पैकेट छुड़ाने के लिए शुल्क चुकाने को कहा')
  await present(page.getByText(hi.offer, { exact: true }))
  assert.equal(await page.locator('.risk').innerText(), hi.levels.HIGH)
  assert.ok(
    await page.evaluate(
      (reason) => window.__spoken.some((line) => line.includes(reason)),
      hi.parcelReason,
    ),
  )
  await home()
  await button(hi.speak).click()
  await source('The courier asked where to leave my parcel')
  await present(page.getByText(hi.parcelFee, { exact: true }))
  await source('no')
  await checkVerdict('LOW', 1)
  assert.deepEqual(errors, [])
  console.log(
    'PASS legacy migration, directory add/edit/remove, duplicate and stale edit protection, offline reload, spoken recipient, changed destination and delivery fee triage',
  )
  const counters = () =>
    page.evaluate(() => [window.__micStarts, window.__spoken.length, window.__opened.length])
  await home()
  const initial = await counters()
  await button(hi.startDictation).click()
  const answer = page.getByRole('textbox', { name: hi.keyboardLabel })
  assert.ok(await answer.evaluate((el) => el === document.activeElement))
  await page.keyboard.insertText('बैंक से कॉल आया, OTP माँग रहे हैं।')
  await present(button(hi.submit))
  assert.equal(await page.locator('.risk').count(), 0)
  await button(hi.submit).click()
  await present(page.getByText(hi.offer, { exact: true }))
  await page.keyboard.insertText('हाँ।')
  await button(hi.submit).click()
  await present(page.getByText(confirmFor('Test contact', '0001'), { exact: true }))
  assert.deepEqual(await counters(), initial)
  await button(hi.useVoice).click()
  await source('no')
  await present(page.getByText(hi.done, { exact: true }))
  assert.equal(await page.evaluate(() => window.__opened.length), initial[2])
  console.log(
    'PASS Hindi dictation focus, reviewed input, no competing mic or speech, family consent and switch back to voice',
  )

  await home()
  await button(hi.startDictation).click()
  await button(hi.oneStatement).click()
  const note = page.getByRole('textbox', { name: hi.noteLabel })
  const ownWords = 'पार्सल का फ़ोन था।'
  await note.fill(ownWords)
  await page.getByText(hi.templateHelp, { exact: true }).click()
  await button(hi.copyTemplate).click()
  await present(page.getByText(hi.copiedTemplate, { exact: true }))
  const template = hi.fields.map((field) => field + ': ').join('\n')
  assert.equal(await page.evaluate(() => window.__copied), template)
  await button(hi.insertHeadings).click()
  assert.equal(await note.inputValue(), ownWords + '\n' + template)
  await page.waitForFunction(
    (at) => document.activeElement?.selectionStart === at,
    ownWords.length + 1 + hi.fields[0].length + 2,
  )
  await page.keyboard.insertText('५,०००')
  await button(hi.reviewStatement).click()
  assert.equal(await page.getByLabel(hi.fields[0], { exact: true }).inputValue(), '५,०००')
  await button(hi.finishStatement).click()
  assert.equal(await page.locator('.report dd').first().innerText(), '५,०००')
  await home()
  await button(hi.changeLang).click()
  await button(en.startDictation).click()
  const beforeNote = await counters()
  const narrative = 'I already sent money. They said it was a parcel fee.'
  const original = [
    narrative,
    'Amount: ₹4,500–₹5,000',
    'समय: 09:05',
    'Method: UPI',
    'Transaction ID: 0007-Ab',
  ].join('\n')
  const storageBefore = await page.evaluate(() => JSON.stringify(localStorage))
  await page.keyboard.insertText(original)
  await button(en.submit).click()
  assert.equal(
    await page.getByRole('textbox', { name: en.noteLabel, exact: true }).inputValue(),
    original,
  )
  await button(en.reviewStatement).click()
  assert.equal(await page.getByLabel(en.fields[1], { exact: true }).inputValue(), '09:05')
  assert.equal(
    await page.getByRole('textbox', { name: en.noteLabel, exact: true }).inputValue(),
    narrative,
  )
  await shot('dictation-review-mobile')
  await button(en.finishStatement).click()
  assert.deepEqual(await page.locator('.report dd').allTextContents(), [
    '₹4,500–₹5,000',
    '09:05',
    'UPI',
    '0007-Ab',
  ])
  await button(en.editStatement).click()
  await page.getByLabel(en.fields[0], { exact: true }).fill('₹8')
  await button(en.cancel).click()
  assert.equal(await page.locator('.report dd').first().innerText(), '₹4,500–₹5,000')
  await button(en.editStatement).click()
  await page.getByLabel(en.fields[0], { exact: true }).fill('₹4,750')
  await page.getByLabel(en.fields[4], { exact: true }).fill('0007-aB-09')
  await button(en.finishStatement).click()
  assert.deepEqual(await counters(), beforeNote)
  await button(en.copyStatement).click()
  await present(page.getByText(en.copiedStatement, { exact: true }))
  const copied = await page.evaluate(() => window.__copied)
  assert.ok(
    copied.includes('Amount: ₹4,750') &&
      copied.includes('Transaction ID: 0007-aB-09') &&
      copied.includes(narrative),
  )
  assert.ok(!copied.includes('₹4,500'))
  await page.evaluate(() => {
    window.__speechDelay = 5000
  })
  await button(en.readStatement).click()
  await page.waitForFunction((value) => window.__spoken.at(-1) === value, copied)
  await button(en.stop).click()
  assert.equal(await page.evaluate(() => window.__busy), false)
  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: () => Promise.reject(new Error('Clipboard denied')),
    }),
  )
  await button(en.copyStatement).click()
  const fallback = page.getByRole('textbox', { name: en.manualCopy, exact: true })
  assert.equal(await fallback.inputValue(), copied)
  assert.ok(
    await fallback.evaluate(
      (el) => el === document.activeElement && el.selectionEnd === el.value.length,
    ),
  )
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), storageBefore)
  await shot('dictation-report-mobile')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await ctx.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await button(hi.startDictation).click()
  await button(hi.oneStatement).click()
  assert.equal(await page.getByLabel(hi.noteLabel, { exact: true }).inputValue(), '')
  await page.keyboard.insertText('मेरे पैसे चले गए।')
  await button(hi.reviewStatement).click()
  await button(hi.finishStatement).click()
  await present(page.getByText('मेरे पैसे चले गए।', { exact: true }))
  await ctx.setOffline(false)
  console.log(
    'PASS bilingual report templates, free narration, exact corrections, cancel, clipboard and manual fallback, matching read-aloud, offline use and session clearing',
  )
  await home()
  await button(hi.speak).click()
  await source('पैसे चले गए')
  await source('पाँच हज़ार')
  await present(page.getByText(hi.prompts[1], { exact: true }))
  await button(hi.oneStatement).click()
  await page.keyboard.insertText('तरीका: UPI')
  await button(hi.reviewStatement).click()
  assert.equal(await page.getByLabel(hi.fields[0], { exact: true }).inputValue(), 'पाँच हज़ार')
  await button(hi.cancel).click()
  await present(page.getByText(hi.prompts[1], { exact: true }))
  await source('कल')
  await present(page.getByText(hi.prompts[2], { exact: true }))
  assert.deepEqual(errors, [])
  assert.equal(await page.evaluate(() => window.__overlap), false)
  console.log('PASS partial guided report survives entering and cancelling dictation review')
  await ctx.close()
} finally {
  await browser?.close()
  await new Promise((done) => server.close(done))
}
