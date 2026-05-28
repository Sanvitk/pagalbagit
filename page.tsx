"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

type QuestionKind = "cards" | "slider" | "emoji" | "chips" | "amount" | "period";
type Answers = Record<string, number>;
type MetricKey = "frequency" | "financial" | "emotional" | "chasing" | "control";

type Question = {
  id: string;
  title: string;
  eyebrow: string;
  kind: QuestionKind;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  options?: { label: string; value: number; hint?: string; emoji?: string }[];
  metric: MetricKey;
  weight: number;
};

type Result = {
  index: number;
  level: "Žema" | "Didėjanti" | "Aukšta" | "Kritinė";
  tone: string;
  profile: string;
  profileText: string;
  weeklySpend: number;
  monthlySpend: number;
  yearlySpend: number;
  fiveYearSpend: number;
  investedFiveYears: number;
  metrics: Record<MetricKey, number>;
  recommendations: string[];
  trend: string;
};

const MAX_WEEKLY_SPEND = 10000;
const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;
const INVESTMENT_RETURN = 0.07;
const HERO_IMAGE = "/dc2e29a2-d394-49a1-9e5b-f9f54db41e48.png";

const questions: Question[] = [
  {
    id: "frequency",
    eyebrow: "Ritmas",
    title: "Kaip dažnai loši?",
    kind: "cards",
    metric: "frequency",
    weight: 1.1,
    options: [
      { label: "Retai", value: 10, hint: "Kartą per mėnesį ar rečiau" },
      { label: "Kartais", value: 35, hint: "Keliskart per mėnesį" },
      { label: "Kas savaitę", value: 65, hint: "Reguliarus įprotis" },
      { label: "Beveik kasdien", value: 92, hint: "Lošimas tapo įpročiu" }
    ]
  },
  {
    id: "amount",
    eyebrow: "Finansai",
    title: "Kiek vidutiniškai išleidi per savaitę?",
    kind: "amount",
    min: 0,
    max: MAX_WEEKLY_SPEND,
    step: 50,
    suffix: "€",
    metric: "financial",
    weight: 1.2
  },
  {
    id: "period",
    eyebrow: "Trukmė",
    title: "Kiek laiko dažniausiai trunka viena lošimo sesija?",
    kind: "period",
    metric: "control",
    weight: 0.8,
    options: [
      { label: "< 30 min", value: 15 },
      { label: "1–2 val.", value: 45 },
      { label: "3–4 val.", value: 70 },
      { label: "Ilgiau", value: 92 }
    ]
  },
  {
    id: "chasing",
    eyebrow: "Atsilošimas",
    title: "Kiek stiprus noras atsilošti pralaimėjus?",
    kind: "slider",
    min: 0,
    max: 100,
    step: 5,
    metric: "chasing",
    weight: 1.25
  },
  {
    id: "secrecy",
    eyebrow: "Atvirumas",
    title: "Ar slepi lošimą arba pralošiamas sumas nuo artimųjų?",
    kind: "chips",
    metric: "control",
    weight: 1,
    options: [
      { label: "Ne", value: 0 },
      { label: "Kartais nutyliu", value: 45 },
      { label: "Dažnai slepiu", value: 78 },
      { label: "Visada meluoju", value: 100 }
    ]
  },
  {
    id: "guilt",
    eyebrow: "Emocijos",
    title: "Kaip dažnai po lošimo jauti kaltę ar nerimą?",
    kind: "emoji",
    metric: "emotional",
    weight: 1.15,
    options: [
      { label: "Ramu", value: 5, emoji: "😌" },
      { label: "Kartais", value: 35, emoji: "😐" },
      { label: "Dažnai", value: 70, emoji: "😟" },
      { label: "Sunku pakelti", value: 96, emoji: "😣" }
    ]
  },
  {
    id: "relationships",
    eyebrow: "Santykiai",
    title: "Ar lošimas trukdo santykiams, darbui ar poilsiui?",
    kind: "chips",
    metric: "emotional",
    weight: 1,
    options: [
      { label: "Nejaučiu", value: 8 },
      { label: "Šiek tiek", value: 38 },
      { label: "Pastebimai", value: 70 },
      { label: "Labai stipriai", value: 96 }
    ]
  },
  {
    id: "debt",
    eyebrow: "Spaudimas",
    title: "Ar teko skolintis arba neapmokėti sąskaitų dėl lošimo?",
    kind: "cards",
    metric: "financial",
    weight: 1.35,
    options: [
      { label: "Niekada", value: 0, hint: "Finansai atskirti" },
      { label: "Vieną kartą", value: 45, hint: "Signalas stebėti" },
      { label: "Kelis kartus", value: 78, hint: "Didelis spaudimas" },
      { label: "Nuolat", value: 100, hint: "Reikia pagalbos plano" }
    ]
  },
  {
    id: "escape",
    eyebrow: "Priežastis",
    title: "Ar loši norėdamas pabėgti nuo išgyvenimų?",
    kind: "slider",
    min: 0,
    max: 100,
    step: 5,
    metric: "emotional",
    weight: 1.05
  }
];

const assessmentSections = [
  { title: "Lošimo įpročiai", description: "Ar lošimas tampa įpročiu.", ids: ["frequency", "period"] },
  { title: "Finansinis poveikis", description: "Finansin4s problemos.", ids: ["amount", "debt"] },
  { title: "Kontrolė", description: "Rib7 ir poveikio vertinimas", ids: ["chasing", "secrecy"] },
  { title: "Emocijos ir santykiai", description: "Lošimas dažnai paveikia ir emocin3 b8sen1.", ids: ["guilt", "relationships", "escape"] }
];

const defaultAnswers = questions.reduce<Answers>((acc, question) => {
  acc[question.id] = question.kind === "amount" ? 80 : question.options?.[0]?.value ?? 35;
  return acc;
}, {});

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

function currency(value: number) {
  return `${new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 0 }).format(value)} €`;
}

function riskCopy(score: number, type: "financial" | "emotional" | "control") {
  if (type === "financial") {
    if (score < 30) return "Lošimams skiriama suma šiuo metu nėra didelė, bet verta stebėti pokyčius.";
    if (score < 60) return "Finansinis poveikis jau matomas. Verta aiškiai atskirti būtinas išlaidas nuo lošimui skiriamos sumos.";
    return "Finansinis poveikis ryškus. Svarbu suvaldyti lošimo išlaidas.";
  }

  if (type === "emotional") {
    if (score < 30) return "Emocinė rizika nedidelė.";
    if (score < 60) return "Matomi emocinio lošimo požymiai.";
    return "Lošimas gali būti tapęs būdu reguliuoti emocijas. Verta ieškoti saugesnės atramos.";
  }

  if (score < 30) return "Kontrolės ribos atrodo gana aiškios.";
  if (score < 60) return "Kartais tampa sunku sustoti arba laikytis iš anksto nusistatytos ribos.";
  return "Kontrolės praradimo signalai ryškūs. Svarbu mažinti impulsinius sprendimus ir nelikti su tuo vienam.";
}

function calculateResult(answers: Answers): Result {
  const metricTotals: Record<MetricKey, { score: number; weight: number }> = {
    frequency: { score: 0, weight: 0 },
    financial: { score: 0, weight: 0 },
    emotional: { score: 0, weight: 0 },
    chasing: { score: 0, weight: 0 },
    control: { score: 0, weight: 0 }
  };

  questions.forEach((question) => {
    const raw = answers[question.id] ?? 0;
    const normalized = question.kind === "amount" ? clamp((raw / MAX_WEEKLY_SPEND) * 100) : clamp(raw);
    metricTotals[question.metric].score += normalized * question.weight;
    metricTotals[question.metric].weight += question.weight;
  });

  const metrics = Object.fromEntries(
    Object.entries(metricTotals).map(([key, value]) => [key, Math.round(value.weight ? value.score / value.weight : 0)])
  ) as Record<MetricKey, number>;

  const categoryScores = {
    financial: Math.round(clamp(metrics.financial * 0.72 + metrics.frequency * 0.18 + metrics.chasing * 0.1)),
    emotional: Math.round(clamp(metrics.emotional * 0.72 + metrics.chasing * 0.18 + metrics.frequency * 0.1)),
    control: Math.round(clamp(metrics.control * 0.52 + metrics.chasing * 0.3 + metrics.frequency * 0.18))
  };

  const index = Math.round(clamp(categoryScores.financial * 0.34 + categoryScores.emotional * 0.33 + categoryScores.control * 0.33));
  const level = index < 25 ? "Žema" : index < 50 ? "Didėjanti" : index < 75 ? "Aukšta" : "Kritinė";
  const weeklySpend = clamp(answers.amount ?? 0, 0, MAX_WEEKLY_SPEND);
  const yearlySpend = weeklySpend * WEEKS_PER_YEAR;
  const monthlySpend = yearlySpend / MONTHS_PER_YEAR;
  const fiveYearSpend = yearlySpend * 5;
  const investedFiveYears = Array.from({ length: 60 }).reduce<number>(
    (total) => (total + monthlySpend) * (1 + INVESTMENT_RETURN / MONTHS_PER_YEAR),
    0
  );

  const dominant = Object.entries(metrics).sort((a, b) => b[1] - a[1])[0][0] as MetricKey;
  const profileMap: Record<MetricKey, [string, string]> = {
    frequency: ["Didėjančio dažnio profilis", "Riziką labiausiai kelia dažnumas: lošimas tampa vis didesne kasdienybės dalimi."],
    financial: ["Finansinės rizikos profilis", "Pagrindinis signalas yra pinigų srautas ir galimas nerimas išlaidų."],
    emotional: ["Emocinės rizikos profilis", "Lošimas gali sukelti emocinę riziką."],
    chasing: ["Atsilošimo impulso profilis", "Didžiausias pavojus kyla po pralaimėjimų, kai norisi greitai susigrąžinti pinigus."],
    control: ["Ribų praradimo profilis", "Rizika didėja tada, kai lošimas pradeda diktuoti sprendimus ar kasdienius pasirinkimus."]
  };

  const recommendations = [
    index >= 50 ? "Padaryk 30 dienų pertrauką ir pašalink greitus prisijungimus prie lošimo paskyrų." : "Nusistatyk aiškų mėnesio limitą ir stebėk jį prieš kiekvieną lošimą.",
    metrics.financial >= 50 ? "Atskirk būtinas išlaidas nuo lošimui skirtos sumos. Nenaudok kreditų ar skolintų pinigų." : "Laikyk lošimui skirtą sumą atskirai nuo santaupų ir sąskaitų.",
    metrics.emotional >= 50 ? "Kai noras lošti kyla dėl streso, pirmiausia padaryk 10 minučių pauzę arba pasikalbėk su žmogumi, kuriuo pasitiki." : "Trumpai pasižymėk, kaip jautiesi prieš ir po lošimo.",
    index >= 75 ? "Jei yra skolų, melo ar kontrolės praradimo požymių, verta kreiptis į pagalbos specialistus." : "Pasidalink planu su žmogumi, kuriuo pasitiki, kad sprendimas neliktų vien tik tavo galvoje."
  ];

  return {
    index,
    level,
    tone:
      level === "Kritinė"
        ? "Signalai ryškūs. Svarbiausia dabar ne kaltinti save, o suvaldyti situaciją."
        : level === "Aukšta"
          ? "Matomi aiškūs rizikos signalai. Verta imtis konkrečių veiksmų jau dabar."
          : level === "Didėjanti"
            ? "Rizika dar valdoma, bet jau verta sustiprinti ribas ir stebėti pokyčius."
            : "Šiuo metu rizika žema. Svarbu išlaikyti aiškias ribas ir savistabą.",
    profile: profileMap[dominant][0],
    profileText: profileMap[dominant][1],
    weeklySpend,
    monthlySpend,
    yearlySpend,
    fiveYearSpend,
    investedFiveYears,
    metrics,
    recommendations,
    trend: index >= 75 ? "Greitai kylanti" : index >= 50 ? "Stiprėjanti" : index >= 25 ? "Stebėtina" : "Stabili"
  };
}

function categoryScores(result: Result) {
  return [
    { title: "Finansinis poveikis", score: Math.round(clamp(result.metrics.financial * 0.72 + result.metrics.frequency * 0.18 + result.metrics.chasing * 0.1)), text: riskCopy(Math.round(clamp(result.metrics.financial * 0.72 + result.metrics.frequency * 0.18 + result.metrics.chasing * 0.1)), "financial" as const) },
    { title: "Emocinis poveikis", score: Math.round(clamp(result.metrics.emotional * 0.72 + result.metrics.chasing * 0.18 + result.metrics.frequency * 0.1)), text: riskCopy(Math.round(clamp(result.metrics.emotional * 0.72 + result.metrics.chasing * 0.18 + result.metrics.frequency * 0.1)), "emotional" as const) },
    { title: "Kontrolės pojūtis", score: Math.round(clamp(result.metrics.control * 0.52 + result.metrics.chasing * 0.3 + result.metrics.frequency * 0.18)), text: riskCopy(Math.round(clamp(result.metrics.control * 0.52 + result.metrics.chasing * 0.3 + result.metrics.frequency * 0.18)), "control" as const) }
  ];
}

function financialComparison(result: Result) {
  if (result.yearlySpend < 300) return "Tai galėjo likti kaip nedidelis finansinis rezervas netikėtiems atvejams.";
  if (result.yearlySpend < 1200) return "Ši suma galėjo prisidėti prie santaupų, mokymų ar kelių ramesnių mėnesio sprendimų.";
  if (result.yearlySpend < 4000) return "Ši suma galėjo tapti finansine pagalve, kelione ar svarbesniu namų pirkiniu.";
  return "Ši suma galėjo prisidėti prie būsto įnašo, didesnio remonto ar tvirtesnio saugumo rezervo.";
}

function timeImpact(result: Result) {
  const weeklyHours = Math.max(1, Math.round(0.5 + result.metrics.frequency * 0.05 + result.metrics.control * 0.025));
  const yearlyEvenings = Math.round((weeklyHours * WEEKS_PER_YEAR) / 3);
  return { weeklyHours, yearlyEvenings, text: `Apytiksliai tai gali reikšti apie ${weeklyHours} val. per savaitę arba ${yearlyEvenings} vakarus per metus.` };
}

function emotionalSignals(result: Result) {
  const signals = [];
  if (result.metrics.financial >= 40) signals.push("įtampa dėl pinigų");
  if (result.metrics.chasing >= 40) signals.push("noras atsilošti");
  if (result.metrics.control >= 45) signals.push("sunkiau sustoti");
  if (result.metrics.emotional >= 45) signals.push("nerimas ar kaltės jausmas");
  if (result.metrics.control >= 60) signals.push("slėpimas");
  return signals.length ? signals.slice(0, 5) : ["aiškios ribos", "daugiau ramybės", "sąmoningas stebėjimas"];
}

function invisibleConsequences(result: Result) {
  return [
    { label: "Laikas", active: result.metrics.frequency >= 35 || result.metrics.control >= 45 },
    { label: "Emocinė būsena", active: result.metrics.emotional >= 35 },
    { label: "Miegas", active: result.metrics.control >= 55 },
    { label: "Dėmesys", active: result.metrics.chasing >= 45 },
    { label: "Finansinis saugumas", active: result.metrics.financial >= 35 },
    { label: "Santykiai", active: result.metrics.control >= 60 },
    { label: "Pasitikėjimas savimi", active: result.index >= 50 }
  ];
}

function alternativeOutcomes(result: Result) {
  const items = ["poilsis", "laikas su artimaisiais", "mokymasis", "asmeniniai tikslai"];
  if (result.yearlySpend >= 600) items.push("finansinis rezervas");
  if (result.yearlySpend >= 1500) items.push("kelionė ar svarbus pirkinys");
  return items.slice(0, 6);
}

function controlJourney(score: number) {
  const steps = [
    "kontroliuoju",
    "darosi sunkiau sustoti",
    "lošimas pradeda veikti sprendimus",
    "kontrolė silpnėja"
  ];
  const active = score < 25 ? 0 : score < 50 ? 1 : score < 75 ? 2 : 3;
  return { steps, active };
}

function lifeRhythm(result: Result) {
  const rhythm = [];
  if (result.metrics.control >= 45) rhythm.push("ilgesni vakarai");
  if (result.metrics.emotional >= 40) rhythm.push("įtampa po lošimo");
  if (result.metrics.chasing >= 45) rhythm.push("mintys apie atsilošimą");
  if (result.metrics.frequency >= 55) rhythm.push("dažnesnė rutina");
  return rhythm.length ? rhythm : ["daugiau stabilumo", "aiškesnės ribos", "ramiau priimami sprendimai"];
}

function thresholdText(result: Result) {
  if (result.index < 25) return "Ribos atrodo pakankamai aiškios. Verta jas išlaikyti ir nepaversti lošimo įpročiu.";
  if (result.index < 50) return "Kai kurios ribos dar laikosi, bet jau matyti signalų, kuriuos verta pastebėti anksčiau.";
  if (result.index < 75) return "Kai kurios ribos pradeda silpnėti. Tai tinkamas momentas sustoti ir sumažinti poveikį.";
  return "Ribos jau stipriai apkrautos. Dabar svarbu ne kaltinti save, o sumažinti poveikį ir pasitelkti pagalbą.";
}

function useAnimatedNumber(value: number) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    const total = 48;
    const tick = () => {
      frame += 1;
      const progress = 1 - Math.pow(1 - frame / total, 3);
      setDisplay(Math.round(value * progress));
      if (frame < total) requestAnimationFrame(tick);
    };

    const id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value]);

  return display;
}

function FloatingBackground() {
  return (
    <div aria-hidden="true" className="fixed inset-0 -z-20 overflow-hidden bg-[#eef1fb]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_14%_0%,rgba(139,92,246,0.18),transparent_32rem),radial-gradient(circle_at_90%_12%,rgba(96,165,250,0.16),transparent_34rem),linear-gradient(180deg,#f6f0ea_0%,#eef1fb_44%,#e4e9f7_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_42%,rgba(71,85,105,0.12)_100%)]" />
    </div>
  );
}

function riskVisual(score: number) {
  if (score < 25) return { label: "🟢 Maža rizika", color: "bg-emerald-500", text: "text-emerald-700", soft: "bg-emerald-500/12", ring: "ring-emerald-500/20", explanation: "Situacija atrodo gana stabili. Svarbiausia išlaikyti aiškias ribas ir stebėti pokyčius." };
  if (score < 50) return { label: "🟡 Padidėjusi rizika", color: "bg-amber-400", text: "text-amber-700", soft: "bg-amber-400/16", ring: "ring-amber-400/25", explanation: "Matyti ženklų, į kuriuos verta atkreipti dėmesį, kol situaciją dar lengva koreguoti." };
  if (score < 75) return { label: "🟠 Didelė rizika", color: "bg-orange-500", text: "text-orange-700", soft: "bg-orange-500/14", ring: "ring-orange-500/25", explanation: "Pastebimi ženklai, kad lošimas pradeda daryti didesnį poveikį kasdieniams sprendimams." };
  return { label: "🔴 Kritinė rizika", color: "bg-red-500", text: "text-red-700", soft: "bg-red-500/14", ring: "ring-red-500/25", explanation: "Signalai ryškūs. Vertėtų sustoti, peržiūrėti ribas ir nelikti su tuo vienam." };
}

function ScoreCircle({ value }: { value: number }) {
  const animated = useAnimatedNumber(value);

  return (
    <div className="relative flex h-56 w-56 items-center justify-center rounded-full bg-white/72 shadow-[0_24px_80px_rgba(91,80,120,0.14)] ring-1 ring-white/80">
      <div className="absolute inset-4 rounded-full border border-violet-200/70" />
      <div className="text-center">
        <div className="font-serif text-7xl tracking-[-0.06em] text-slate-950">{animated}</div>
        <div className="mt-2 text-xs uppercase tracking-[0.3em] text-slate-500">rizikos indeksas</div>
      </div>
    </div>
  );
}

function QuestionControl({ question, value, onChange }: { question: Question; value: number; onChange: (value: number) => void }) {
  if (question.kind === "slider" || question.kind === "amount") {
    const isAmount = question.kind === "amount";
    const percent = ((value - (question.min ?? 0)) / ((question.max ?? 100) - (question.min ?? 0))) * 100;

    return (
      <div className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div className="text-2xl font-medium tracking-[-0.03em] text-slate-950">{isAmount ? currency(value) : `${value}%`}</div>
          <div className="text-sm text-slate-500">{isAmount ? "per savaitę" : "subjektyvus įvertinimas"}</div>
        </div>
        <input
          aria-label={question.title}
          className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-violet-500"
          style={{ background: `linear-gradient(to right, rgba(124,58,237,0.78) ${percent}%, rgba(203,213,225,0.9) ${percent}%)` }}
          type="range"
          min={question.min}
          max={question.max}
          step={question.step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {question.options?.map((option) => {
        const selected = value === option.value;

        return (
          <button
            key={option.label}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-2xl border px-4 py-3 text-left transition duration-300 ${
              selected ? "border-violet-300 bg-violet-50 text-slate-950 shadow-sm" : "border-slate-200/80 bg-white/62 text-slate-700 hover:border-violet-200 hover:bg-white"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              {option.emoji && <span>{option.emoji}</span>}
              <span>{option.label}</span>
            </div>
            {option.hint && <div className="mt-1 text-xs leading-5 text-slate-500">{option.hint}</div>}
          </button>
        );
      })}
    </div>
  );
}

function Hero({ onStart }: { onStart: () => void }) {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative isolate min-h-screen overflow-hidden bg-[#eef1fb] px-6 py-10 text-slate-950 md:px-12 lg:px-20">
      <motion.div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 -z-10 w-full lg:w-[72%]"
        initial={reduceMotion ? false : { scale: 1.04, opacity: 0.9 }}
        animate={reduceMotion ? undefined : { scale: 1.08, opacity: 1 }}
        transition={{ duration: 24, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
      >
        <img
          src={HERO_IMAGE}
          alt=""
          className="h-full w-full object-cover object-center"
          style={{
            WebkitMaskImage: "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.22) 19%, black 42%, black 100%)",
            maskImage: "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.22) 19%, black 42%, black 100%)"
          }}
        />
      </motion.div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_80%_34%,rgba(139,92,246,0.18),transparent_26rem),radial-gradient(circle_at_88%_48%,rgba(96,165,250,0.15),transparent_20rem),linear-gradient(90deg,#eef1fb_0%,#edf0fb_34%,rgba(237,240,251,0.74)_52%,rgba(237,240,251,0.10)_100%)]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_center,transparent_42%,rgba(71,85,105,0.16)_100%)]" />
      <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-[#eef1fb] to-transparent" />
      <div aria-hidden="true" className="absolute bottom-0 left-0 h-48 w-[38rem] bg-[radial-gradient(ellipse_at_bottom_left,rgba(124,58,237,0.10),transparent_68%)]" />

      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-7xl flex-col">
        <div className="flex flex-1 items-center">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.08 }} className="w-full max-w-[36rem] pb-8">
            <h1 className="font-serif text-[4.35rem] font-medium leading-[0.92] tracking-[-0.06em] text-slate-950 md:text-[5.6rem]">
              Lošimo <span className="text-violet-600">kaina.</span>
            </h1>
            <p className="mt-5 text-lg leading-8 text-slate-700 md:text-xl">Kiek tau iš tikrųjų kainuoja lošimas?</p>

            <div className="mt-6 flex max-w-[23rem] items-start gap-3 rounded-2xl bg-white/58 px-4 py-3.5 text-sm leading-6 text-slate-600 shadow-[0_18px_55px_rgba(91,80,120,0.10)] ring-1 ring-white/70 backdrop-blur-md">
              <div className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-violet-100 text-violet-700">
                <span className="text-xs">✓</span>
              </div>
              <span>Anonimiška. Be paskyros. Duomenys lieka tavo naršyklėje.</span>
            </div>

            <button onClick={onStart} className="focus-ring mt-6 inline-flex items-center gap-5 rounded-2xl bg-violet-600 px-7 py-5 text-base font-semibold text-white shadow-[0_18px_50px_rgba(124,58,237,0.24)] transition hover:translate-y-[-1px] hover:bg-violet-500">
              Pradėti įsivertinimą
              <span className="text-xl leading-none">↗</span>
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
function Assessment({ answers, setAnswers, onFinish }: { answers: Answers; setAnswers: (answers: Answers) => void; onFinish: () => void }) {
  return (
    <main className="relative mx-auto w-full max-w-6xl px-5 py-16 text-slate-800 md:px-8 md:py-24">
      <div aria-hidden="true" className="absolute right-0 top-8 -z-10 h-80 w-80 rounded-full bg-violet-400/14 blur-3xl" />
      <section className="mb-16 border-b border-slate-200/80 pb-12">
        <div className="max-w-3xl">
          <div className="text-sm uppercase tracking-[0.32em] text-violet-600/80">Savęs įsivertinimas</div>
          <h2 className="mt-5 font-serif text-5xl font-medium tracking-[-0.05em] text-slate-950 md:text-7xl">Įvertink savo santykį su lošimu.</h2>
          <p className="mt-6 text-lg leading-8 text-slate-600">Tai nėra testas ir nėra diagnozė. Atsakymus gali keisti prieš pateikdamas rezultatą.</p>
        </div>
      </section>

      <div className="space-y-14">
        {assessmentSections.map((section) => (
          <section key={section.title} className="grid gap-8 md:grid-cols-[0.34fr_0.66fr]">
            <div className="md:sticky md:top-8 md:self-start">
              <div className="text-sm font-medium text-violet-700">{section.title}</div>
              <p className="mt-3 max-w-xs text-sm leading-6 text-slate-500">{section.description}</p>
            </div>
            <div className="grid gap-4">
              {section.ids.map((id) => {
                const question = questions.find((item) => item.id === id)!;

                return (
                  <div key={question.id} className="rounded-[1.75rem] bg-white/66 p-5 shadow-[0_18px_60px_rgba(91,80,120,0.08)] ring-1 ring-white/80 backdrop-blur-md md:p-6">
                    <div className="mb-5">
                      <div className="mb-2 text-xs uppercase tracking-[0.28em] text-violet-600/70">{question.eyebrow}</div>
                      <h4 className="text-xl font-medium tracking-[-0.02em] text-slate-950">{question.title}</h4>
                    </div>
                    <QuestionControl question={question} value={answers[question.id]} onChange={(value) => setAnswers({ ...answers, [question.id]: value })} />
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-16 flex flex-col items-start gap-5 border-t border-slate-200/80 pt-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-sm leading-6 text-slate-500">Rezultatas bus saugomas tik tavo naršyklėje. Jį galėsi peržiūrėti ir pradėti iš naujo.</p>
        <button onClick={onFinish} className="focus-ring rounded-2xl bg-violet-600 px-8 py-4 font-semibold text-white shadow-[0_18px_50px_rgba(124,58,237,0.22)] transition hover:bg-violet-500">
          Parodyti mano lošimo profilį
        </button>
      </div>
    </main>
  );
}
function Results({ result, onRestart }: { result: Result; onRestart: () => void }) {
  const mainRisk = riskVisual(result.index);
  const moneyMeaning = financialComparison(result);
  const time = timeImpact(result);
  const signals = emotionalSignals(result);
  const consequences = invisibleConsequences(result);
  const alternatives = alternativeOutcomes(result);
  const journey = controlJourney(result.index);
  const rhythm = lifeRhythm(result);
  const threshold = thresholdText(result);
  const yearlyText =
    result.yearlySpend >= 100000
      ? "Metinė suma labai didelė. Vietoje to, kad ją dramatizuotume grafikais, svarbiausia ją sustabdyti ir peržiūrėti ribas."
      : `Pagal tavo atsakymą tai sudaro apie ${currency(result.monthlySpend)} per mėnesį ir ${currency(result.yearlySpend)} per metus.`;

  return (
    <main className="relative mx-auto w-full max-w-6xl px-5 py-16 text-slate-800 md:px-8 md:py-24">
      <div aria-hidden="true" className="absolute left-1/2 top-24 -z-10 h-96 w-96 -translate-x-1/2 rounded-full bg-violet-400/12 blur-3xl" />
      <section className="mb-10 border-b border-slate-200/80 pb-10">
        <div className="max-w-4xl">
          <div className="text-sm uppercase tracking-[0.32em] text-violet-600/80">Tavo profilis</div>
          <h2 className="mt-5 font-serif text-5xl font-medium tracking-[-0.05em] text-slate-950 md:text-7xl">Esama situacija.</h2>
          <p className="mt-6 text-lg leading-8 text-slate-600">Rezultatas nėra vertinimas ar diagnozė. Tai būdas aiškiau suvokti, kaip lošimas veikia pinigus, emocijas ir gebėjimą sustoti.</p>
        </div>
      </section>

      <section className="space-y-12">
        <div className={`relative overflow-hidden rounded-[2.5rem] bg-white/78 p-7 shadow-[0_24px_90px_rgba(91,80,120,0.12)] ring-1 ${mainRisk.ring} md:p-10`}>
          <div aria-hidden="true" className={`absolute right-8 top-8 h-28 w-28 rounded-full ${mainRisk.soft} blur-2xl`} />
          <div className="relative max-w-3xl">
            <div className={`mb-6 inline-flex rounded-full px-5 py-2.5 text-base font-semibold ${mainRisk.soft} ${mainRisk.text}`}>{mainRisk.label}</div>
            <h3 className="font-serif text-5xl tracking-[-0.05em] text-slate-950 md:text-6xl">Kur dabar yra riba</h3>
            <p className="mt-5 text-xl leading-9 text-slate-600">{threshold}</p>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-500">{mainRisk.explanation}</p>
          </div>
        </div>

        <div className="rounded-[2rem] bg-white/60 p-6 shadow-[0_14px_44px_rgba(91,80,120,0.06)] ring-1 ring-white/80 md:p-8">
          <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Atstumas nuo savikontrolės</div>
          <div className="mt-7 grid gap-4 md:grid-cols-4">
            {journey.steps.map((step, index) => (
              <div key={step} className={`rounded-2xl p-4 ${index <= journey.active ? "bg-violet-50 text-slate-950" : "bg-white/58 text-slate-500"}`}>
                <div className={`mb-4 h-2 rounded-full ${index <= journey.active ? mainRisk.color : "bg-slate-200"}`} />
                <div className="text-sm leading-6">{step}</div>
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-slate-500">Kontrolė dažniausiai nesilpnėja staiga. Ji po truputį tolsta, kai ribos tampa vis lengviau peržengiamos.</p>
        </div>

        <div>
          <div className="mb-5 max-w-2xl">
            <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Nematomi padariniai</div>
            <p className="mt-3 leading-7 text-slate-600">Lošimas dažnai pirmiausia paliečia ne vien pinigus. Jis gali keisti ritmą, dėmesį ir pasitikėjimą savo sprendimais.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {consequences.map((item) => (
              <div key={item.label} className={`rounded-2xl px-4 py-4 text-sm ${item.active ? "bg-white/76 text-slate-800 ring-1 ring-violet-100" : "bg-white/42 text-slate-400 ring-1 ring-white/70"}`}>
                <div className={`mb-3 h-1.5 w-10 rounded-full ${item.active ? "bg-violet-500/70" : "bg-slate-200"}`} />
                {item.label}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-[1.8rem] bg-white/68 p-6 shadow-[0_14px_44px_rgba(91,80,120,0.07)] ring-1 ring-white/80">
            <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Ši suma galėjo būti panaudota: </div>
            <p className="mt-4 leading-7 text-slate-600">{yearlyText}</p>
            <p className="mt-4 text-sm leading-6 text-slate-500">{moneyMeaning}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {alternatives.map((item) => (
                <span key={item} className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">{item}</span>
              ))}
            </div>
          </div>

          <div className="rounded-[1.8rem] bg-white/68 p-6 shadow-[0_14px_44px_rgba(91,80,120,0.07)] ring-1 ring-white/80">
            <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Gyvenimo ritmas</div>
            <h3 className="mt-4 font-serif text-3xl text-slate-950">{time.weeklyHours} val. per savaitę</h3>
            <p className="mt-4 leading-7 text-slate-600">{time.text}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {rhythm.map((item) => (
                <span key={item} className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">{item}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[0.44fr_0.56fr]">
          <div className="rounded-[1.8rem] bg-white/68 p-6 shadow-[0_14px_44px_rgba(91,80,120,0.07)] ring-1 ring-white/80">
            <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Kas dažniausiai lieka po lošimo</div>
            <div className="mt-5 flex flex-wrap gap-2">
              {signals.map((signal) => (
                <span key={signal} className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">{signal}</span>
              ))}
            </div>
            <p className="mt-5 text-sm leading-6 text-slate-500">Rizika dažnai pradeda atrodyti normali, kai lošimas tampa įprasta rutina.</p>
          </div>

          <div className="rounded-[1.8rem] bg-white/68 p-6 shadow-[0_14px_44px_rgba(91,80,120,0.07)] ring-1 ring-white/80">
            <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Kas dar tavo kontrolėje</div>
            <p className="mt-4 leading-7 text-slate-600">Net ir dabar galima sustabdyti augimą, susigrąžinti ribas ir sumažinti poveikį kasdienybei.</p>
            <div className="mt-5 space-y-3">
              {result.recommendations.slice(0, 3).map((item, index) => (
                <div key={item} className="flex gap-4 rounded-2xl bg-slate-50/90 p-4 text-sm leading-6 text-slate-700">
                  <span className="text-violet-600/70">0{index + 1}</span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-14 border-t border-slate-200/80 pt-12">
        <div className="max-w-3xl">
          <div className="text-sm uppercase tracking-[0.28em] text-violet-600/70">Pagalba ir kitas žingsnis</div>
          <h3 className="mt-4 font-serif text-4xl tracking-[-0.04em] text-slate-950">Yra kitas žingsnis.</h3>
          <p className="mt-4 text-lg leading-8 text-slate-600">Jei jauti, kad lošimas pradeda daryti didesnį poveikį kasdienybei, pagalba yra prieinama. Pirmas žingsnis nebūtinai turi būti didelis.</p>
        </div>

        <div className="mt-7 rounded-[2.2rem] bg-gradient-to-br from-violet-50/95 via-white/78 to-blue-50/80 p-7 shadow-[0_22px_80px_rgba(91,80,120,0.12)] ring-1 ring-violet-100/80 md:p-8">
          <p className="max-w-3xl text-lg leading-8 text-slate-600">Nebenoriu-losti.lt teikia informaciją, konsultacijų galimybes ir pagalbą žmonėms, susiduriantiems su lošimo problemomis bei jų artimiesiems.</p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <a className="focus-ring rounded-2xl bg-violet-600 px-8 py-4 text-base font-semibold text-white shadow-[0_20px_56px_rgba(124,58,237,0.28)] transition hover:-translate-y-0.5 hover:bg-violet-500 hover:shadow-[0_24px_68px_rgba(124,58,237,0.34)]" href="https://nebenoriu-losti.lt/" target="_blank" rel="noreferrer">Gauti pagalbą</a>
            <a className="focus-ring rounded-2xl border border-violet-100 bg-white/64 px-6 py-4 text-slate-700 transition hover:border-violet-200 hover:bg-white" href="https://nelosti.lpt.lt/" target="_blank" rel="noreferrer">Apriboti galimybę lošti</a>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button onClick={onRestart} className="focus-ring rounded-2xl border border-slate-200 bg-white/58 px-6 py-3 text-slate-700">Pradėti iš naujo</button>
          <button onClick={() => window.print()} className="focus-ring rounded-2xl border border-slate-200 bg-white/58 px-6 py-3 text-slate-700">Išsaugoti PDF</button>
        </div>
      </section>
    </main>
  );
}

export default function Home() {
  const [phase, setPhase] = useState<"hero" | "assessment" | "results">("hero");
  const [answers, setAnswers] = useState<Answers>(defaultAnswers);
  const result = useMemo(() => calculateResult(answers), [answers]);

  useEffect(() => {
    const saved = localStorage.getItem("mano-losimo-profilis");
    if (saved) {
      const parsed = JSON.parse(saved) as { answers?: Answers };
      if (parsed.answers) setAnswers({ ...defaultAnswers, ...parsed.answers });
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("mano-losimo-profilis", JSON.stringify({ answers }));
  }, [answers]);

  useEffect(() => {
    if (phase === "results") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [phase]);

  return (
    <>
      <FloatingBackground />

      <AnimatePresence mode="wait">
        {phase === "hero" && (
          <motion.div key="hero" exit={{ opacity: 0 }}>
            <Hero onStart={() => setPhase("assessment")} />
          </motion.div>
        )}
        {phase === "assessment" && (
          <motion.div key="assessment" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Assessment answers={answers} setAnswers={setAnswers} onFinish={() => setPhase("results")} />
          </motion.div>
        )}
        {phase === "results" && (
          <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Results
              result={result}
              onRestart={() => {
                setAnswers(defaultAnswers);
                setPhase("assessment");
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
