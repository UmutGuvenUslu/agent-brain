// What a person can do with the brain: every feature, skill and command in one
// line each. Typed as /yardim (Turkish) or /brain-help (English) in a chat, the
// message hook shows this text and ends the turn before a model is called.
import { count } from './boot.mjs'
import { accepted } from './project.mjs'
import { load } from './store.mjs'
import { clip, fold } from './text.mjs'
import { about } from './skills.mjs'

// Some editors put the open file above the command, so the last line counts.
// Codex refuses slash commands it does not know, so there the word alone or $yardim does it.
const ALONE = /(?:^|\n)\s*\[?[/$](yardim|brain-help)(?:\]\([^)\n]*\))?[?!. ]*$|^(?:brain )?(yardim)[?!. ]*$|^brain (help)$/
const WITH_MORE = /(?:^|\n)\/(yardim|brain-help) [^\n]*$/
const VIEW_ALONE = /(?:^|\n)\s*\[?[/$](harita|brain-view|brain view)(?:\]\([^)\n]*\))?[?!. ]*$|^brain (view|harita)[?!. ]*$/
const SYNC_EXPORT = /(?:^|\n)\s*\[?[/$](?:sync|brain-sync|brain sync|senkron)(?:\]\([^)\n]*\))?[?!. ]*$|^brain (?:sync|senkron)[?!. ]*$/
const SYNC_IMPORT = /(?:^|\n)\s*(?:[/$](?:sync|brain-sync|brain sync|senkron)|brain (?:sync|senkron))\s+(?:get|al|import)(?:\s+([\s\S]*))?$/

/**
 * The language if the message asks to open the visual map, otherwise nothing.
 */
export function asksView(message) {
  const s = fold(message).trim()
  const m = VIEW_ALONE.exec(s)
  return !m ? '' : m.slice(1).includes('harita') ? 'tr' : 'en'
}

/**
 * Parses a zero-token /sync or /sync get <CODE> hook command.
 * Returns { mode: 'export' } or { mode: 'import', raw } or null.
 */
export function asksSync(message) {
  const raw = String(message || '').trim()
  const folded = fold(raw)
  if (SYNC_EXPORT.test(folded)) return { mode: 'export' }
  const m = SYNC_IMPORT.exec(folded)
  if (m) {
    // Extract original-case payload after "get"/"al"/"import" so base64url case is preserved!
    const orig = /(?:^|\n)\s*(?:[/$](?:sync|brain-sync|brain sync|senkron)|brain (?:sync|senkron))\s+(?:get|al|import)(?:\s+([\s\S]*))?$/i.exec(raw)
    return { mode: 'import', raw: (orig?.[1] || '').trim() }
  }
  return null
}

/**
 * The language if the message asks for the guide, otherwise nothing. Many sites
 * have a page called /yardim, so "/yardim gives a 404" is left alone, except
 * where our command file makes the agent read it as the command anyway.
 */
export function asksGuide(message, agent = '') {
  const s = fold(message).trim()
  const m = ALONE.exec(s) || (['claude', 'gemini'].includes(agent) && WITH_MORE.exec(s))
  return !m ? '' : m.slice(1).includes('yardim') ? 'tr' : 'en'
}

const TEXT = {
  tr: {
    title: 'agent-brain: bütün yapay zekâ araçlarının ortak belleği',
    free: 'Bu metni hook gösterdi: modele gitmedi, token harcamadı.',
    chat: 'Sohbette /yardim yazınca da çıkar (Codex terminalinde $yardim): hook gösterir, modele gitmez, token harcamaz.',
    idea: 'Bir araçta verdiğin karar, başka bir araçta açtığın yeni oturumda da bilinir. Normal konuşman yeter: ajan notları kendisi arar, kendisi kaydeder.',
    here: (name, n) => `Bu proje: ${name}, ${n} not`,
    off: name => `Bu proje: ${name}. Brain burada kapalı: hiçbir şey okunmaz ve kaydedilmez. Açmak için bu klasörde brain accept yaz.`,
    now: 'Son durum',
    none: 'Bu klasör bir proje değil, o yüzden hiçbir not yüklenmedi.',
    features: ['ÖZELLİKLER', [
      ['Proje seçimi', 'brain yalnız brain accept yazdığın projelerde çalışır, ötekilerde tamamen sessizdir. brain accept off kapatır, notlar silinmez.'],
      ['Bağlanma', 'oturum açılınca projenin en önemli notları okunur; kaç not olursa olsun yaklaşık 400 token. Hook kurulu değilse ajana şunu yaz: Terminalde `brain` komutunu çalıştır.'],
      ['Arama', 'gerisi gerektiğinde aranır. "Ödeme hatasını nasıl çözmüştük?" diye sorman yeter. Türkçe ve İngilizce notlar birbirini bulur, yazım hatası sorun olmaz.'],
      ['Kaydetme', 'ajan kararları gerekçesiyle, hataları çözümüyle, ayrıca bilgileri, yapılacakları ve tercihlerini kaydeder. Şifre ve anahtar kaydedilmez.'],
      ['Sen de söyle', 'ajan bazen önemli bir şeyi atlayabilir. Çok önemli bir kararda "bunu kaydet", uzun bir oturumu kapatırken "handoff yap" de: kalan işi ve notları toparlar.'],
      ['Mesaj hook\'u', 'mesajın bir notla ilgiliyse o not ajana kendiliğinden iletilir. İlgili not yoksa hiçbir şey eklenmez.'],
      ['Son durum', 'ajan işi bırakırken nerede kaldığını yazar, sonraki oturum oradan sürer.'],
      ['Bağlantılar', 'aynı konudaki notlar birbirine bağlanır; biri açılınca ötekiler de görünür.'],
      ['Ayrı projeler', 'her projenin notları kendi dosyasındadır. Yalnız içinde olduğun projeninki okunur.'],
      ['Öneri', '"Başka projede buna benzer sorun oldu mu?" diye sorarsan öteki projelere de bakılır ve çözümün hangi projeden geldiği söylenir. Sormazsan bakılmaz.'],
      ['Genel tercih', '"Bunu her projede hatırla: kısa cevap ver" dersen bütün projelerde geçerli olur.'],
      ['Web sohbetleri', 'ChatGPT ve DeepSeek gibi terminali olmayan sohbetlerde brain pack belleği panoya kopyalar, brain paste sohbetten çıkan notları geri alır.'],
      ['Harita', 'sohbette ya da terminalde brain harita yazınca not haritası tarayıcıda açılır. Sohbette hook açar, token harcamaz.'],
      ['Bilgisayarlar arası', 'sohbette ya da terminalde brain sync yazınca projenin notları tek bir koda dönüşür; öteki bilgisayarda brain sync get KOD onları tekrarlamadan birleştirir. Sohbette hook yapar, token harcamaz.'],
    ]],
    skills: 'HAZIR SKILL\'LER ("debug skill\'ini kullan" demen yeter; adımları ancak o zaman okunur)',
    own: 'SENİN SKILL\'LERİN',
    make: 'Yeni skill için: "Az önce yaptığımızı deploy adında skill yap" de.',
    commands: ['TERMİNAL KOMUTLARI (istersen; ajan bunları kendisi kullanır)', [
      ['brain accept | accept off', 'brain\'i bu projede açar, kapatır'],
      ['brain', 'bu projenin belleğini gösterir'],
      ['brain find KELİME', 'notlarda arar'],
      ['brain get 12', 'notu ayrıntısı ve bağlantılarıyla açar'],
      ['brain add \'d: karar: nedeni\'', 'not ekler (d karar, b hata, f bilgi, t yapılacak, p tercih)'],
      ['brain edit 12 \'yeni metin\' | rm 12 | restore 12', 'düzeltir, arşive kaldırır, geri getirir'],
      ['brain now \'durum; sıradaki adım\'', 'son durumu yazar'],
      ['brain me \'tercih\'', 'her projede geçerli tercih ekler'],
      ['brain suggest KELİME', 'öteki projelerde arar'],
      ['brain skill | skill AD | skill new AD', 'skill\'leri listeler, açar, yenisini oluşturur'],
      ['brain projects | init AD | rename AD', 'projeleri listeler, ekler, adlandırır'],
      ['brain private on', 'bu projeyi öneri aramasına kapatır'],
      ['brain setup | setup --undo', 'kurulu araçları bağlar, bağlantıyı geri alır'],
      ['brain sync | sync get KOD', 'notları başka bilgisayara taşır, orada birleştirir'],
      ['brain pack | paste | view | mcp config', 'web sohbetleri, harita, terminalsiz uygulamalar'],
    ]],
    scope: { project: 'bu proje', yours: 'her proje' },
    call: 'Bu bilgisayarda "brain" yerine şunu yaz',
  },
  en: {
    title: 'agent-brain: one memory for all your AI tools',
    free: 'Shown by a hook: this text did not go to the model and cost no tokens.',
    chat: 'In a chat type /brain-help ($brain-help in the Codex terminal): a hook shows it, no model, no tokens.',
    idea: 'A decision made in one tool is known in the next session of any other tool. Just talk as usual: the agent looks notes up and saves them by itself.',
    here: (name, n) => `This project: ${name}, ${count(n)}`,
    off: name => `This project: ${name}. The brain is off here: nothing is read or saved. To turn it on, run brain accept in this folder.`,
    now: 'Now',
    none: 'This folder is no project, so no notes are loaded.',
    features: ['FEATURES', [
      ['Your choice', 'the brain only works in projects where you ran brain accept and is silent everywhere else. brain accept off turns it off and keeps the notes.'],
      ['Connecting', 'a new session reads the most important notes of the project: about 400 tokens, however many notes there are. Without hooks, send the agent: Run `brain` in the terminal.'],
      ['Search', 'the rest is looked up when needed. Just ask "how did we fix the payment bug?". Turkish and English notes find each other, typos are fine.'],
      ['Saving', 'the agent saves decisions with their reason, bugs with their fix, facts, todos and your preferences. Passwords and keys are refused.'],
      ['Say it yourself', 'an agent can miss something important. For a big decision say "save this"; before you close a long session say "do a handoff": it gathers the open work and the notes.'],
      ['Message hook', 'if a note is about your message, the agent gets it by itself. If none is, nothing is added.'],
      ['Now', 'the agent writes down where it stopped, and the next session continues there.'],
      ['Links', 'notes about the same thing are linked; opening one shows the others.'],
      ['Separate projects', 'every project has its own file. Only the project you are in is read.'],
      ['Suggestions', 'ask "did we have something like this in another project?" and the other projects are searched too, naming the one it comes from. Never without asking.'],
      ['Global preferences', 'say "remember for every project: keep answers short".'],
      ['Web chats', 'for ChatGPT, DeepSeek and others without a terminal, brain pack copies the memory to the clipboard and brain paste brings the new notes back.'],
      ['Map', 'type brain view in a chat or a terminal and the map of the notes opens in the browser. In a chat a hook does it, without tokens.'],
      ['Between computers', 'type brain sync in a chat or a terminal to turn the notes of the project into one code; on the other computer brain sync get CODE merges them without duplicates. In a chat a hook does it, without tokens.'],
    ]],
    skills: 'BUILT IN SKILLS (say "use the debug skill"; the steps are only read then)',
    own: 'YOUR SKILLS',
    make: 'For a new one say: "make a skill called deploy out of what we just did".',
    commands: ['TERMINAL COMMANDS (if you like; the agent uses them by itself)', [
      ['brain accept | accept off', 'turns the brain on or off in this project'],
      ['brain', 'shows the memory of this project'],
      ['brain find WORDS', 'searches the notes'],
      ['brain get 12', 'a whole note with its links'],
      ['brain add \'d: decision: reason\'', 'saves a note (d decision, b bug, f fact, t todo, p preference)'],
      ['brain edit 12 \'new text\' | rm 12 | restore 12', 'corrects, archives, brings back'],
      ['brain now \'state; next step\'', 'where you are'],
      ['brain me \'preference\'', 'a preference for every project'],
      ['brain suggest WORDS', 'searches the other projects'],
      ['brain skill | skill NAME | skill new NAME', 'lists, opens and creates skills'],
      ['brain projects | init NAME | rename NAME', 'lists, adds and renames projects'],
      ['brain private on', 'keeps this project out of suggestions'],
      ['brain setup | setup --undo', 'connects the installed tools, or disconnects them'],
      ['brain sync | sync get CODE', 'carries the notes to another computer and merges them there'],
      ['brain pack | paste | view | mcp config', 'web chats, map, apps without a terminal'],
    ]],
    scope: { project: 'this project', yours: 'every project' },
    call: 'On this computer type this instead of "brain"',
  },
}

/**
 * Agents refuse a slash command they do not know before any hook sees it, so
 * some need a file per command. Its text only matters if the hook did not run.
 */
export const COMMANDS = {
  yardim: { about: 'agent-brain: her özellik ve skill, kısaca (token harcamaz)', body: 'The agent-brain hook did not run. Reply only this: Hook çalışmadı. Terminalde `brain yardim` yaz.' },
  'brain-help': { about: 'agent-brain: every feature and skill in short (costs no tokens)', body: 'The agent-brain hook did not run. Reply only this: Type `brain guide` in a terminal.' },
}

/** project: its name, or nothing in a folder that is no project. */
export function guide({ lang, home, project, cmd = 'brain', hook = false, markdown = false }) {
  const t = TEXT[lang]
  const on = !!project && accepted(home, { name: project })
  const doc = on ? load(home, project) : null
  const part = ([title, rows]) =>
    markdown
      ? ['', `### ${title}`, ...rows.map(([name, what]) => `- **${name}:** ${what}`)]
      : ['', title, ...rows.map(([name, what]) => `• ${name}: ${what}`)]
  const skills = about(home, project)
  const builtin = skills.filter(s => s.scope === 'built in')
  const own = skills.filter(s => s.scope !== 'built in')
  return [
    markdown ? `**${t.title}**` : t.title,
    ...(markdown ? ['', `_${hook ? t.free : t.chat}_`] : [hook ? t.free : t.chat]),
    '', t.idea,
    '', doc ? t.here(project, doc.notes.length) : project ? t.off(project) : t.none,
    ...(doc?.now ? [`${t.now}: ${clip(doc.now.text, 60)}`] : []),
    ...part(t.features),
    ...part([t.skills, builtin.map(s => [s.name, lang === 'tr' && s.tr || s.first])]),
    ...(own.length ? part([t.own, own.map(s => [`${s.name} (${t.scope[s.scope]})`, clip(s.about, 40)])]) : []),
    ...(markdown ? ['', t.make] : [t.make]),
    ...part(t.commands),
    ...(cmd === 'brain' ? [] : ['', `${t.call}: ${cmd}`]),
  ].join('\n')
}
