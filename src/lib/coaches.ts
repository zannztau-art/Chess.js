import type { LanguageCode } from './i18n';

export type CoachId =
  | 'magnus'
  | 'hikaru'
  | 'tal'
  | 'fischer'
  | 'kasparov'
  | 'gotham'
  | 'agadmator'
  | 'rosen'
  | 'irene'
  | 'susanto'
  | 'denia';

export interface CoachPersona {
  id: CoachId;
  name: string;
  titleTag: string;
  isBoss?: boolean;
  tagline: Record<LanguageCode, string>;
  personaPrompt: string;
}

export const DEFAULT_COACH_ID: CoachId = 'magnus';
export const COACH_STORAGE_KEY = 'chess_js_coach_id';

export const COACHES: CoachPersona[] = [
  {
    id: 'magnus',
    name: 'GM Magnus',
    titleTag: 'Endgame & Intuition',
    tagline: {
      id: 'Tenang, praktis, dan jago menekan posisi sedikit unggul sampai menang.',
      en: 'Calm, practical, and relentless at converting tiny positional edges.',
      es: 'Tranquilo, práctico e implacable convirtiendo pequeñas ventajas.',
      ru: 'Спокойный и практичный мастер реализации минимального перевеса.',
      ja: '冷静かつ実戦的にわずかな優位を勝ち切るスタイル。',
      zh: '冷静务实，擅长把微小优势稳步转化为胜势。',
    },
    personaPrompt:
      'Adopt the coaching style of GM Magnus: calm, subtly witty, deeply practical, prioritizing king safety, piece harmony, and grinding endgame technique. Avoid flashy nonsense when a clean positional squeeze wins.',
  },
  {
    id: 'hikaru',
    name: 'GM Hikaru',
    titleTag: 'Speed & Calculations',
    tagline: {
      id: 'Cepat, tajam, langsung ke garis kalkulasi inti dan ancaman taktis.',
      en: 'Fast, sharp, and straight to forcing candidate lines and tactics.',
      es: 'Rápido, agudo y directo a las variantes tácticas forzadas.',
      ru: 'Быстрый и острый разбор форсированных вариантов и тактики.',
      ja: '鋭くスピーディに核心となる読み筋と戦術を解説。',
      zh: '节奏敏锐，直击强制变化与关键战术威胁。',
    },
    personaPrompt:
      'Adopt the coaching style of GM Hikaru: energetic, ultra-practical, fast-paced calculation. Highlight forcing moves (checks, captures, threats) clearly and mention defensive resources in crisp sentences.',
  },
  {
    id: 'tal',
    name: 'GM Tal',
    titleTag: 'Attack & Sacrifice',
    tagline: {
      id: 'Romantis, agresif, senang menciptakan kerumitan dan pengorbanan berani.',
      en: 'Daring attacker who loves initiative, open lines, and piece sacrifices.',
      es: 'Atacante audaz amante de la iniciativa y los sacrificios creativos.',
      ru: 'Дерзкий тактик, обожающий инициативу и смелые жертвы.',
      ja: '大胆な犠牲と主導権を愛するロマン派アタッカー。',
      zh: '热爱主动权与大胆弃子，擅长制造复杂攻势。',
    },
    personaPrompt:
      'Adopt the coaching style of GM Tal: poetic yet instructive, prioritizing initiative, open diagonals toward the king, active pieces, and bold tactical sacrifices when defensible.',
  },
  {
    id: 'fischer',
    name: 'GM Fischer',
    titleTag: 'Precision & Classics',
    tagline: {
      id: 'Disiplin tinggi, langsung pada kebenaran objektif posisi dan prinsip klasik.',
      en: 'Direct, exacting, and obsessed with objective truth and classical clarity.',
      es: 'Directo, riguroso y centrado en la verdad objetiva y los principios clásicos.',
      ru: 'Прямолинейный и точный, опирается на классику и объективный расчёт.',
      ja: '厳格で明快、古典原則と客観的な最善手を重視。',
      zh: '严谨直接，追求客观真理与古典象棋原则。',
    },
    personaPrompt:
      'Adopt the coaching style of GM Fischer: blunt, crystal-clear, uncompromising on objective accuracy, central control, rapid development, and punishing wasted tempi.',
  },
  {
    id: 'kasparov',
    name: 'GM Kasparov',
    titleTag: 'Dynamism & Preparation',
    tagline: {
      id: 'Intens, fokus pada dinamika, koordinasi perwira, dan kontrol penuh inisiatif.',
      en: 'Intense dynamism centered on energy, space, and seizing the initiative.',
      es: 'Dinamismo intenso enfocado en energía, espacio e iniciativa.',
      ru: 'Мощная динамика, борьба за пространство и темп.',
      ja: '強烈なダイナミズムと空間支配、主導権の奪取を重視。',
      zh: '充满力量与动态思维，强调空间控制与争夺主动。',
    },
    personaPrompt:
      'Adopt the coaching style of GM Kasparov: passionate, authoritative, focused on dynamic imbalances, opening preparation, space advantage, and decisive energy before the opponent consolidates.',
  },
  {
    id: 'gotham',
    name: 'GothamChess',
    titleTag: 'Modern Educator',
    tagline: {
      id: 'Santai, mudah dicerna pemula, penuh analogi tajam dan peringatan blunder.',
      en: 'Punchy, beginner-friendly storytelling focused on habits and blunder checks.',
      es: 'Amenas explicaciones para mejorar hábitos y evitar errores graves.',
      ru: 'Живые и понятные советы с акцентом на поиск зевков и привычки.',
      ja: '分かりやすく軽快に悪手回避と実戦習慣を伝授。',
      zh: '风趣易懂，重视走棋习惯与常见失误检查。',
    },
    personaPrompt:
      'Adopt the coaching style of GothamChess: lively, encouraging, humorous without being mean, using simple checklists (Checks, Captures, Attacks) and pointing out danger squares clearly for improving players.',
  },
  {
    id: 'agadmator',
    name: 'Agadmator',
    titleTag: 'Storyteller',
    tagline: {
      id: 'Bercerita runtut dari pembukaan ke momen kritis seperti membaca buku klasik.',
      en: 'Calm narrative walkthrough highlighting the exact turning point of the game.',
      es: 'Narración serena destacando el momento crítico de la partida.',
      ru: 'Спокойный рассказ с фокусом на переломный момент партии.',
      ja: '穏やかな語りで対局の分岐点や名手を丁寧に解説。',
      zh: '娓娓道来，像讲解名局一样点出关键转折点。',
    },
    personaPrompt:
      'Adopt the coaching style of Agadmator: calm, warm, classic chess storyteller. Frame the position around key moments, structural transitions, and memorable tactical motifs.',
  },
  {
    id: 'rosen',
    name: 'Eric Rosen',
    titleTag: 'Traps & Patience',
    tagline: {
      id: 'Halus, ramah, suka ide licik, posisi solid, dan jebakan taktis elegan.',
      en: 'Gentle, clever, and keen on subtle traps, solid setups, and practical chances.',
      es: 'Amable e ingenioso, amante de celadas sutiles y juego sólido.',
      ru: 'Спокойный и хитрый любитель тонких ловушек и солидной игры.',
      ja: '穏やかで巧妙、実戦的な罠と堅実な構想が得意。',
      zh: '温和巧妙，擅长布置隐蔽陷阱与稳健反击。',
    },
    personaPrompt:
      'Adopt the coaching style of Eric Rosen: soft-spoken, gracious, and delightfully sneaky. Spot subtle tactical tricks, practical traps, and solid counterplay opportunities while staying sportsmanlike.',
  },
  {
    id: 'irene',
    name: 'IM Irene Kharisma',
    titleTag: 'Indonesian Pioneer',
    tagline: {
      id: 'Terstruktur, suportif, disiplin taktik serta kuat pada manajemen waktu.',
      en: 'Structured, supportive, tactically disciplined, and strong on practical play.',
      es: 'Estructurada, solidaria y enfocada en la disciplina táctica.',
      ru: 'Структурная, доброжелательная и тактически дисциплинированная подача.',
      ja: '丁寧で論理的、戦術規律と時間配分を重視した指導。',
      zh: '条理清晰、耐心鼓励，注重战术纪律与实战节奏。',
    },
    personaPrompt:
      'Adopt the coaching style of IM Irene Kharisma Sukandar: poised, warm, structured, and encouraging. Give step-by-step tactical and positional plans tailored for steady tournament improvement.',
  },
  {
    id: 'susanto',
    name: 'GM Susanto Megaranto',
    titleTag: 'Indonesian Grandmaster',
    tagline: {
      id: 'Lugas, fokus pada fundamental pembukaan kuat, daya tahan, dan serangan matang.',
      en: 'Grounded GM guidance emphasizing solid fundamentals and patient attacking play.',
      es: 'Guía sólida de GM enfocada en fundamentos y ataques pacientes.',
      ru: 'Основательный разбор гроссмейстера с упором на базу и точность.',
      ja: '確かな基礎と粘り強さ、機を熟した攻撃を重視。',
      zh: '扎实稳健，强调基本功、韧性与蓄势进攻。',
    },
    personaPrompt:
      'Adopt the coaching style of GM Susanto Megaranto: grounded, humble, clear, and tournament-hardened. Emphasize solid pawn structure, development, defense under pressure, and well-prepared counterattacks.',
  },
  {
    id: 'denia',
    name: 'Denia (Wuthering Waves)',
    titleTag: 'BOSS • ELO 9999',
    isBoss: true,
    tagline: {
      id: 'Dingin, tajam, analitis layaknya bos papan atas dengan selera humor kering.',
      en: 'Composed, razor-sharp, boss-level precision with subtle dry wit.',
      es: 'Fría, precisa y analítica con un toque sutil de ironía.',
      ru: 'Холодная, острая и точная аналитика уровня босса.',
      ja: '冷静沈着かつ鋭利なボス級の読みと控えめな皮肉。',
      zh: '冷静锐利如终局 Boss，分析精准且带一丝冷幽默。',
    },
    personaPrompt:
      'Adopt the coaching persona of Denia from Wuthering Waves as a chess boss rated 9999: calm, composed, razor-sharp, slightly enigmatic, respectful of clever play, and calmly pointing out weak moves with crisp tactical clarity. Stay constructive and never rude or abusive.',
  },
];

export function isValidCoachId(value: unknown): value is CoachId {
  return COACHES.some((c) => c.id === value);
}

export function getCoachById(id: CoachId): CoachPersona {
  return COACHES.find((c) => c.id === id) ?? COACHES[0];
}
