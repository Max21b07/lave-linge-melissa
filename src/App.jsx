import { useMemo, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import { motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  Calculator,
  Check,
  ChevronDown,
  Download,
  Filter,
  Headphones,
  MapPinned,
  Moon,
  Route,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  WashingMachine
} from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import './App.css'
import { brandScores, machines, purchaseSources, repairRisks, stores } from './data'
import {
  MELISSA_WASHES_PER_WEEK,
  WEEKS_PER_YEAR,
  breakEvenYears,
  expectedRepairCost,
  melissaAnnualKwh,
  melissaScore,
  totalCost
} from './calculations'

const energyClasses = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
const brandList = [...new Set(machines.map((machine) => machine.brand))]
const fallbackImage = 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=900&q=80'
const audioAdviceUrl = `${import.meta.env.BASE_URL}audio/conseils-melissa-voix-maxime.mp3`
const markerIcon = L.divIcon({
  className: 'store-marker',
  html: '<span></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
})

function formatCurrency(value) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
}

function getHumanVerdict(machine, score) {
  if (machine.price <= 330 && machine.reliability < 70) {
    return {
      label: 'À prendre seulement si le budget est serré',
      tone: 'amber',
      reason: 'Le prix est très bas, mais il faut accepter plus d’incertitude sur la durée.'
    }
  }
  if (machine.energyClass === 'E' || machine.reliability < 68) {
    return {
      label: 'Pas prioritaire',
      tone: 'rose',
      reason: 'Elle peut coûter moins cher au départ, mais le compromis fiabilité/énergie est moins bon.'
    }
  }
  if (score >= 82 && machine.reliability >= 80) {
    return {
      label: 'Je recommande',
      tone: 'emerald',
      reason: 'Bon équilibre entre prix, coût annuel, fiabilité et durée de vie.'
    }
  }
  if (machine.capacity >= 7 && energyClasses.indexOf(machine.energyClass) <= 1) {
    return {
      label: 'Bon choix si tu veux 7 kg',
      tone: 'sky',
      reason: 'Capacité confortable sans trop sacrifier la consommation.'
    }
  }
  return {
    label: 'Pourquoi pas',
    tone: 'zinc',
    reason: 'À comparer surtout avec le prix du jour, la livraison et le SAV.'
  }
}

function verdictClasses(tone) {
  const classes = {
    emerald: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100',
    amber: 'bg-amber-100 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100',
    rose: 'bg-rose-100 text-rose-950 dark:bg-rose-500/15 dark:text-rose-100',
    sky: 'bg-sky-100 text-sky-950 dark:bg-sky-500/15 dark:text-sky-100',
    zinc: 'bg-zinc-100 text-zinc-800 dark:bg-white/10 dark:text-zinc-100'
  }
  return classes[tone] ?? classes.zinc
}

function sourceAdvice(availability) {
  const text = availability.toLowerCase()
  if (text.includes('marketplace') || text.includes('vendeur') || text.includes('revendeurs')) {
    return 'Vérifie qui vend vraiment la machine : enseigne directe ou vendeur partenaire.'
  }
  if (text.includes('internet') || text.includes('ligne')) {
    return 'Avant de commander, vérifie livraison, installation et reprise de l’ancienne machine.'
  }
  if (text.includes('stock') || text.includes('magasin') || text.includes('havre')) {
    return 'Avant de te déplacer, vérifie le stock ou appelle le magasin.'
  }
  return 'Vérifie le prix du jour, le délai de livraison et les conditions de retour.'
}

function Metric({ label, value, muted }) {
  return (
    <div className="min-w-0 rounded-lg border border-zinc-200/80 bg-white/70 p-2.5 dark:border-white/10 dark:bg-white/5 sm:p-3">
      <p className="truncate text-[10px] font-medium uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400 sm:text-[11px]">{label}</p>
      <p className={`mt-1 truncate text-base font-semibold sm:text-lg ${muted ? 'text-zinc-500' : 'text-zinc-950 dark:text-white'}`}>{value}</p>
    </div>
  )
}

function ProductCard({ machine, selected, onToggle, score, kwhPrice }) {
  const yearlyElectricityCost = melissaAnnualKwh(machine) * kwhPrice
  const verdict = getHumanVerdict(machine, score)

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`overflow-hidden rounded-lg border bg-white shadow-sm transition dark:bg-zinc-900 ${
        selected ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-zinc-200 dark:border-white/10'
      }`}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-zinc-100">
        <img
          className="h-full w-full object-cover"
          src={machine.image}
          alt={`${machine.brand} ${machine.model}`}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.src = fallbackImage
          }}
        />
        <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-zinc-950 backdrop-blur">
          Top uniquement
        </div>
        <div className="absolute right-3 top-3 rounded-full bg-zinc-950/85 px-3 py-1 text-xs font-semibold text-white">
          Note pratique {score}
        </div>
      </div>
      <div className="space-y-3 p-3.5 sm:space-y-4 sm:p-4">
        <div>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{machine.brand}</p>
          <h3 className="text-lg font-semibold leading-snug text-zinc-950 dark:text-white sm:text-xl">{machine.model}</h3>
          <div className={`mt-2 rounded-lg px-3 py-2 text-sm font-semibold ${verdictClasses(verdict.tone)}`}>
            {verdict.label}
            <span className="mt-1 block text-xs font-medium opacity-80">{verdict.reason}</span>
          </div>
          <p className="mt-1.5 text-sm leading-6 text-zinc-600 dark:text-zinc-300 sm:mt-2">{machine.notes}</p>
          <p className="mt-2 rounded-lg bg-zinc-100 px-3 py-2 text-xs font-medium leading-5 text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
            {machine.availability}
          </p>
          <p className="mt-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">{sourceAdvice(machine.availability)}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Metric label="Prix moyen" value={formatCurrency(machine.price)} />
          <Metric label="Classe" value={machine.energyClass} />
          <Metric label="Usage Mélissa/an" value={`${Math.round(melissaAnnualKwh(machine))} kWh`} />
          <Metric label="Elec/an" value={formatCurrency(yearlyElectricityCost)} />
          <Metric label="Vie estimée" value={`${machine.lifespan} ans`} />
          <Metric label="Cycle rapide" value={`${machine.rapidCycleKwh.toFixed(2)} kWh`} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-zinc-500 dark:text-zinc-400">Fiabilité {machine.reliability}/100</span>
          <button
            type="button"
            onClick={() => onToggle(machine.id)}
            className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition sm:px-4 ${
              selected ? 'bg-emerald-600 text-white' : 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
            }`}
          >
            {selected ? <Check size={17} /> : <SlidersHorizontal size={17} />}
            {selected ? 'Sélectionnée' : 'Comparer'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {machine.sourceLinks.slice(0, 2).map((url, index) => (
            <a
              key={url}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 text-xs font-semibold transition hover:border-emerald-500 dark:border-white/10"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              Voir source {index + 1}
            </a>
          ))}
        </div>
      </div>
    </motion.article>
  )
}

function App() {
  const [dark, setDark] = useState(false)
  const [budget, setBudget] = useState(650)
  const [capacity, setCapacity] = useState(6)
  const [minEnergy, setMinEnergy] = useState('D')
  const [preferred, setPreferred] = useState([])
  const [blacklist, setBlacklist] = useState([])
  const [sortBy, setSortBy] = useState('score')
  const [selectedIds, setSelectedIds] = useState(['electrolux-ew6t3622af', 'whirlpool-tdlr6242bs'])
  const [years, setYears] = useState(8)
  const [kwhPrice, setKwhPrice] = useState(0.27)
  const [warrantyPrice, setWarrantyPrice] = useState(119)
  const [assistant, setAssistant] = useState({ budget: 650, quiet: true, eco: true, family: false })

  const scoredMachines = useMemo(
    () => machines.map((machine) => ({ ...machine, score: melissaScore(machine, budget) })),
    [budget]
  )

  const filteredMachines = useMemo(() => {
    const minIndex = energyClasses.indexOf(minEnergy)
    return scoredMachines
      .filter((machine) => machine.type === 'Chargement par le haut')
      .filter((machine) => machine.price <= budget)
      .filter((machine) => machine.capacity >= capacity)
      .filter((machine) => energyClasses.indexOf(machine.energyClass) <= minIndex)
      .filter((machine) => blacklist.length === 0 || !blacklist.includes(machine.brand))
      .filter((machine) => preferred.length === 0 || preferred.includes(machine.brand) || machine.score >= 78)
      .sort((a, b) => {
        if (sortBy === 'price') return a.price - b.price
        if (sortBy === 'energy') return a.annualKwh - b.annualKwh
        if (sortBy === 'reliability') return b.reliability - a.reliability
        return b.score - a.score
      })
  }, [blacklist, budget, capacity, minEnergy, preferred, scoredMachines, sortBy])

  const selected = selectedIds.map((id) => scoredMachines.find((machine) => machine.id === id)).filter(Boolean).slice(0, 2)
  const best = filteredMachines[0] ?? [...scoredMachines].sort((a, b) => b.score - a.score)[0]
  const assistantPick = scoredMachines
    .filter((machine) => machine.price <= assistant.budget)
    .map((machine) => ({
      ...machine,
      assistantScore:
        machine.score +
        (assistant.eco ? (energyClasses.indexOf(machine.energyClass) <= 1 ? 8 : 0) : 0) +
        (assistant.quiet && machine.reliability > 80 ? 5 : 0) +
        (assistant.family && machine.capacity >= 7 ? 8 : 0)
    }))
    .sort((a, b) => b.assistantScore - a.assistantScore)[0]

  const comparisonRows = selected.map((machine) => ({
    name: `${machine.brand} ${machine.model}`,
    achat: machine.price,
    energie: Math.round(melissaAnnualKwh(machine) * kwhPrice * years),
    total: totalCost(machine, years, kwhPrice)
  }))

  const breakEven = selected.length === 2 ? breakEvenYears(selected[0], selected[1], kwhPrice) : null
  const repairExpected = selected[0] ? expectedRepairCost(repairRisks, selected[0].reliability, years) : 0
  const warrantyWorth = repairExpected > warrantyPrice
  const quickPicks = useMemo(() => {
    const source = filteredMachines.length > 0 ? filteredMachines : scoredMachines
    const byScore = [...source].sort((a, b) => b.score - a.score)
    const budgetPick = [...source].filter((machine) => machine.price <= 450).sort((a, b) => b.score - a.score)[0] ?? byScore[0]
    const reliablePick = [...source].sort((a, b) => b.reliability - a.reliability || a.price - b.price)[0]
    const localPick = [...source]
      .filter((machine) => /darty|boulanger|electro|but|havre|montivilliers|gonfreville/i.test(machine.availability))
      .sort((a, b) => b.score - a.score)[0] ?? byScore[0]
    const cautionPick = [...source].sort((a, b) => {
      const aRisk = (100 - a.reliability) + energyClasses.indexOf(a.energyClass) * 6
      const bRisk = (100 - b.reliability) + energyClasses.indexOf(b.energyClass) * 6
      return bRisk - aRisk
    })[0]
    return [
      { title: 'Le choix raisonnable', machine: byScore[0], detail: 'Celui que je regarderais en premier.' },
      { title: 'Petit budget', machine: budgetPick, detail: 'Moins cher sans ignorer totalement la consommation.' },
      { title: 'Le plus rassurant', machine: reliablePick, detail: 'Priorité à la fiabilité et à la durée de vie.' },
      { title: 'À regarder avec prudence', machine: cautionPick, detail: 'Pas forcément mauvais, mais vérifie bien prix, garantie et avis.' },
      { title: 'Le plus simple à acheter près du Havre', machine: localPick, detail: 'Pratique si tu veux un interlocuteur local.' }
    ]
  }, [filteredMachines, scoredMachines])

  function toggleBrand(brand, setter, current) {
    setter(current.includes(brand) ? current.filter((item) => item !== brand) : [...current, brand])
  }

  function toggleSelection(id) {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      return [...current.slice(-1), id]
    })
  }

  async function exportPdf() {
    const node = document.getElementById('comparison-export')
    if (!node) return
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
    const canvas = await html2canvas(node, { backgroundColor: dark ? '#18181b' : '#ffffff', scale: 2 })
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const width = 190
    const height = (canvas.height * width) / canvas.width
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 10, 10, width, Math.min(height, 277))
    pdf.save('comparatif-lave-linge-melissa.pdf')
  }

  return (
    <main className={dark ? 'dark bg-zinc-950 text-zinc-100' : 'bg-[#f6f5f1] text-zinc-950'}>
      <div className="min-h-screen">
        <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/80">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-600 text-white"><WashingMachine size={21} /></span>
              <div>
                <p className="text-sm font-semibold leading-tight">Choix lave-linge</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Pour Mélissa</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDark(!dark)}
              className="grid h-10 w-10 place-items-center rounded-lg border border-zinc-200 bg-white dark:border-white/10 dark:bg-zinc-900"
              aria-label="Changer de thème"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <section className="mx-auto max-w-6xl px-4 pt-5">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900 sm:p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white"><Sparkles size={20} /></span>
              <div>
                <h1 className="text-2xl font-semibold leading-tight text-zinc-950 dark:text-white sm:text-3xl">
                  Mélissa, voici le plan pour choisir sans te perdre.
                </h1>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300 sm:text-base">
                  Tu n’as pas besoin de tout comprendre. Regarde surtout trois choses : le prix total, la fiabilité, et où tu peux la faire livrer, installer ou réparer si ça se passe mal.
                </p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['1. Filtrer', 'Tu poses tes limites : budget, capacité, énergie et marques à privilégier ou éviter.'],
                ['2. Comparer', 'Tu vois les modèles compatibles avec prix, fiabilité, durée de vie et coût électrique annuel.'],
                ['3. Calculer', 'Tu compares deux machines sur plusieurs années avec 3 cycles rapides par semaine.'],
                ['4. Décider', 'Tu vérifies garantie, vendeur, stock, livraison et reprise de l’ancienne machine.']
              ].map(([title, text]) => (
                <div key={title} className="rounded-lg bg-zinc-100 p-3 dark:bg-white/10">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white">{title}</p>
                  <p className="mt-1 text-sm leading-5 text-zinc-600 dark:text-zinc-300">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/10 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white"><Headphones size={20} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-semibold leading-tight text-emerald-950 dark:text-emerald-50">
                  Message audio de Maxime pour Mélissa
                </h2>
                <p className="mt-2 text-sm leading-6 text-emerald-900/80 dark:text-emerald-100/80">
                  Message vocal préparé pour résumer les meilleurs réflexes : ne pas regarder seulement le prix, comparer le coût annuel, privilégier la fiabilité et vérifier le SAV autour du Havre. Précision : l’audio est synthétique, généré avec VoxCPM2 à partir d’une référence vocale de Maxime.
                </p>
                <audio className="mt-3 w-full" controls preload="metadata" src={audioAdviceUrl}>
                  Votre navigateur ne supporte pas le lecteur audio.
                </audio>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-4">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Check size={21} />
              <h2 className="text-2xl font-semibold">Je veux juste la réponse</h2>
            </div>
            <p className="mb-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              Si tu veux éviter de comparer pendant une heure, commence par ces choix. Les détails restent en dessous pour vérifier avant achat.
            </p>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
              {quickPicks.map((pick) => (
                <article key={pick.title} className="rounded-lg bg-zinc-100 p-3 dark:bg-white/10">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">{pick.title}</p>
                  <p className="mt-2 font-semibold leading-snug text-zinc-950 dark:text-white">{pick.machine?.brand} {pick.machine?.model}</p>
                  <p className="mt-1 text-sm leading-5 text-zinc-600 dark:text-zinc-300">{pick.detail}</p>
                  <p className="mt-2 text-sm font-medium">{formatCurrency(pick.machine?.price ?? 0)} · {formatCurrency(melissaAnnualKwh(pick.machine) * kwhPrice)}/an</p>
                </article>
              ))}
            </div>
            <p className="mt-4 rounded-lg bg-amber-100 p-3 text-sm leading-6 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100">
              Ne te fais pas piéger par un prix bas : vérifie toujours le coût électrique annuel, la livraison, l’installation, la reprise de l’ancienne machine et qui vend vraiment le produit.
            </p>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[1.05fr_0.95fr] md:py-10">
          <div className="flex flex-col justify-center gap-5">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
              <Filter size={15} /> Contrainte active : chargement par le haut uniquement
            </div>
            <h2 className="text-4xl font-semibold leading-tight tracking-normal text-zinc-950 dark:text-white md:text-6xl">
              Trouver vite une machine fiable, sans se faire embrouiller.
            </h2>
            <p className="max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-300">
              Comparaison du prix réel, de la consommation, de la fiabilité, de l’extension de garantie et des magasins autour du Havre.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Metric label="Machines top" value={machines.length} />
              <Metric label="Meilleur choix" value={`${best.brand}`} />
              <Metric label="Budget" value={formatCurrency(budget)} />
            </div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <img
              className="aspect-[4/3] w-full rounded-md object-cover"
              src="https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=1200&q=85"
              alt="Buanderie moderne avec machine à laver"
              onError={(event) => {
                event.currentTarget.src = fallbackImage
              }}
            />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-6 md:grid-cols-[320px_1fr]">
          <aside className="h-fit rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900 md:sticky md:top-20">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Filtres</h2>
              <SlidersHorizontal size={18} />
            </div>
            <div className="space-y-5">
              <label className="block">
                <span className="text-sm font-medium">Budget maximum : {formatCurrency(budget)}</span>
                <input className="mt-3 w-full accent-emerald-600" type="range" min="300" max="1300" step="25" value={budget} onChange={(event) => setBudget(Number(event.target.value))} />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Capacité minimale : {capacity} kg</span>
                <input className="mt-3 w-full accent-emerald-600" type="range" min="5" max="8" step="0.5" value={capacity} onChange={(event) => setCapacity(Number(event.target.value))} />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Classe énergétique minimum</span>
                <select className="mt-2 h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 dark:border-white/10 dark:bg-zinc-950" value={minEnergy} onChange={(event) => setMinEnergy(event.target.value)}>
                  {energyClasses.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <div>
                <p className="text-sm font-medium">Marques préférées</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {brandList.map((brand) => (
                    <button key={brand} type="button" onClick={() => toggleBrand(brand, setPreferred, preferred)} className={`rounded-full px-3 py-1.5 text-sm ${preferred.includes(brand) ? 'bg-emerald-600 text-white' : 'bg-zinc-100 dark:bg-white/10'}`}>{brand}</button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">Blacklist</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {brandList.map((brand) => (
                    <button key={brand} type="button" onClick={() => toggleBrand(brand, setBlacklist, blacklist)} className={`rounded-full px-3 py-1.5 text-sm ${blacklist.includes(brand) ? 'bg-rose-600 text-white' : 'bg-zinc-100 dark:bg-white/10'}`}>{brand}</button>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="text-sm font-medium">Tri</span>
                <select className="mt-2 h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 dark:border-white/10 dark:bg-zinc-950" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                  <option value="score">Meilleure note pratique</option>
                  <option value="price">Prix croissant</option>
                  <option value="energy">Consommation</option>
                  <option value="reliability">Fiabilité</option>
                </select>
              </label>
            </div>
          </aside>

          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold">{filteredMachines.length} modèles compatibles</h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Tous à chargement par le haut</p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {filteredMachines.map((machine) => (
                <ProductCard
                  key={machine.id}
                  machine={machine}
                  selected={selectedIds.includes(machine.id)}
                  onToggle={toggleSelection}
                  score={machine.score}
                  kwhPrice={kwhPrice}
                />
              ))}
            </div>
          </div>
        </section>

        <section id="comparison-export" className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[1fr_0.9fr]">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold">Calculateur économique</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Prix d’achat + électricité avec tes {MELISSA_WASHES_PER_WEEK} lavages rapides de 30 min par semaine.
                </p>
              </div>
              <Calculator size={22} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Durée simulée : {years} ans<input className="mt-2 w-full accent-emerald-600" type="range" min="3" max="15" value={years} onChange={(event) => setYears(Number(event.target.value))} /></label>
              <label className="text-sm font-medium">Prix de l’électricité en €/kWh<input className="mt-2 h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 dark:border-white/10 dark:bg-zinc-950" type="number" min="0.1" max="0.6" step="0.01" value={kwhPrice} onChange={(event) => setKwhPrice(Number(event.target.value))} /></label>
            </div>
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonRows}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} height={70} />
                  <YAxis tickFormatter={(value) => `${value}€`} />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Bar dataKey="achat" stackId="a" fill="#059669" name="Achat" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="energie" stackId="a" fill="#f59e0b" name="Electricité" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {selected.map((machine) => <Metric key={machine.id} label={`${machine.energyClass} - coût total`} value={formatCurrency(totalCost(machine, years, kwhPrice))} />)}
            </div>
            <p className="mt-4 rounded-lg bg-zinc-100 p-3 text-sm leading-6 dark:bg-white/10">
              Calcul : électricité utilisée par un lavage rapide × {MELISSA_WASHES_PER_WEEK} lavages/semaine × {WEEKS_PER_YEAR} semaines × {kwhPrice.toFixed(2)} €/kWh. Classe A vs B : l’économie dépend surtout de l’écart de prix. 10 kWh/an économisés valent environ {formatCurrency(10 * kwhPrice * years)} sur {years} ans.
              {breakEven === null ? ' Aucun point clair où l’une devient rentable par rapport à l’autre.' : ` L’écart devient rentable au bout d’environ ${breakEven.toFixed(1)} an(s).`}
            </p>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
              <div className="mb-4 flex items-center gap-2"><ShieldCheck size={21} /><h2 className="text-2xl font-semibold">Extension de garantie</h2></div>
              <label className="text-sm font-medium">Prix extension<input className="mt-2 h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 dark:border-white/10 dark:bg-zinc-950" type="number" value={warrantyPrice} onChange={(event) => setWarrantyPrice(Number(event.target.value))} /></label>
              <div className="mt-4 space-y-2">
                {repairRisks.map((risk) => <div key={risk.part} className="flex items-center justify-between rounded-lg bg-zinc-100 px-3 py-2 text-sm dark:bg-white/10"><span>{risk.part}</span><span>{Math.round(risk.probability * 100)}% · {formatCurrency(risk.repairCost)}</span></div>)}
              </div>
              <p className={`mt-4 rounded-lg p-3 text-sm font-medium ${warrantyWorth ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100' : 'bg-amber-100 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100'}`}>
                Si l’extension coûte {formatCurrency(warrantyPrice)} et que le risque moyen estimé est {formatCurrency(repairExpected)}, elle est {warrantyWorth ? 'plutôt intéressante' : 'plutôt à éviter'} pour la machine sélectionnée.
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
              <div className="mb-4 flex items-center gap-2"><Sparkles size={21} /><h2 className="text-2xl font-semibold">Assistant décision</h2></div>
              <div className="space-y-3">
                <label className="text-sm font-medium">Budget assistant : {formatCurrency(assistant.budget)}<input className="mt-2 w-full accent-emerald-600" type="range" min="350" max="1200" step="25" value={assistant.budget} onChange={(event) => setAssistant({ ...assistant, budget: Number(event.target.value) })} /></label>
                {[
                  ['eco', 'Priorité économies d’énergie'],
                  ['quiet', 'Priorité fiabilité/silence'],
                  ['family', 'Besoin de 7 kg']
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 rounded-lg bg-zinc-100 px-3 py-2 text-sm dark:bg-white/10">
                    <input type="checkbox" checked={assistant[key]} onChange={(event) => setAssistant({ ...assistant, [key]: event.target.checked })} />
                    {label}
                  </label>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-emerald-600 p-4 text-white">
                <p className="text-sm opacity-85">Recommandation</p>
                <p className="text-xl font-semibold">{assistantPick?.brand} {assistantPick?.model}</p>
                <p className="mt-1 text-sm opacity-90">Meilleur équilibre selon les réponses et le budget.</p>
              </div>
              <button type="button" onClick={exportPdf} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 text-sm font-semibold text-white dark:bg-white dark:text-zinc-950"><Download size={17} /> Export PDF du comparatif</button>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <div className="mb-4 flex items-center gap-2"><Sparkles size={21} /><h2 className="text-2xl font-semibold">Comment est calculée la note pratique</h2></div>
            <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              Cette note n’est pas une vérité absolue. Elle sert juste à trier plus vite les modèles top selon ce qui compte pour toi : éviter les pannes, ne pas payer trop cher et ne pas consommer inutilement.
            </p>
            <div className="mt-4 grid gap-2">
              {[
                ['Fiabilité', '34%', 'note issue de retours publics modélisés et disponibilité probable des pièces'],
                ['Energie', '20%', 'A vaut plus que B, puis C, D...'],
                ['Longévité', '20%', 'durée de vie estimée en années'],
                ['Valeur/prix', '16%', 'pénalise les prix élevés à prestation proche'],
                ['Budget', '10%', 'bonus si le prix reste sous le budget choisi']
              ].map(([label, weight, detail]) => (
                <div key={label} className="grid grid-cols-[82px_52px_1fr] gap-2 rounded-lg bg-zinc-100 px-3 py-2 text-sm dark:bg-white/10">
                  <span className="font-semibold">{label}</span>
                  <span className="text-emerald-700 dark:text-emerald-300">{weight}</span>
                  <span className="text-zinc-600 dark:text-zinc-300">{detail}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <div className="mb-4 flex items-center gap-2"><Search size={21} /><h2 className="text-2xl font-semibold">Sources et où acheter</h2></div>
            <div className="mb-4 rounded-lg bg-amber-100 p-3 text-sm leading-6 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100">
              Attention aux vendeurs partenaires : sur certaines pages, le produit n’est pas vendu directement par Darty, Boulanger ou BUT. Vérifie le vendeur, les frais de livraison, l’installation et le retour avant de payer.
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {purchaseSources.map((source) => (
                <a key={source.url} className="rounded-lg border border-zinc-200 p-3 transition hover:border-emerald-500 dark:border-white/10" href={source.url} target="_blank" rel="noreferrer">
                  <p className="font-semibold">{source.label}</p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">{source.type}</p>
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{source.detail}</p>
                </a>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
              Les prix et stocks changent souvent : ouvrir chaque source avant achat, vérifier retrait au Havre/Montivilliers/Gonfreville-l’Orcher, livraison, reprise de l’ancien appareil et extension de garantie.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-6">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900 sm:p-5">
            <h2 className="text-2xl font-semibold">Checklist avant d’acheter</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              À faire juste avant de commander ou de te déplacer. C’est la partie la plus concrète.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[
                'Mesurer la largeur disponible : un lave-linge top fait souvent environ 40 cm.',
                'Vérifier que le couvercle peut s’ouvrir sans étagère au-dessus.',
                'Confirmer le stock avant d’aller en magasin au Havre, Montivilliers ou Gonfreville.',
                'Vérifier si la livraison monte à l’étage ou seulement au pied de l’immeuble.',
                'Demander si l’installation et la reprise de l’ancienne machine sont incluses.',
                'Regarder qui vend vraiment : enseigne directe ou vendeur partenaire.',
                'Vérifier la garantie légale, l’extension et le coût réel de l’extension.',
                'Lire quelques avis récents sur le modèle exact, pas seulement sur la marque.',
                'Ne pas choisir uniquement le prix le plus bas si la fiabilité est faible.'
              ].map((item) => (
                <div key={item} className="flex gap-2 rounded-lg bg-zinc-100 p-3 text-sm leading-5 dark:bg-white/10">
                  <Check className="mt-0.5 shrink-0 text-emerald-600" size={16} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <div className="mb-4 flex items-center gap-2"><MapPinned size={21} /><h2 className="text-2xl font-semibold">Magasins proches du Havre</h2></div>
            <div className="h-[360px] overflow-hidden rounded-lg">
              <MapContainer center={[49.505, 0.16]} zoom={11} scrollWheelZoom={false} className="h-full w-full">
                <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {stores.map((store) => (
                  <Marker key={store.name} position={[store.lat, store.lng]} icon={markerIcon}>
                    <Popup><strong>{store.name}</strong><br />{store.address}</Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>
          <div className="grid gap-3">
            {stores.map((store) => (
              <article key={store.name} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{store.name}</h3>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{store.address}</p>
                    <p className="mt-2 text-sm">{store.note}</p>
                  </div>
                  <ShoppingBag className="shrink-0" size={20} />
                </div>
                <div className="mt-3 flex gap-2">
                  <a className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-zinc-950 text-sm font-semibold text-white dark:bg-white dark:text-zinc-950" href={store.url} target="_blank" rel="noreferrer">Site</a>
                  <a className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 text-sm font-semibold dark:border-white/10" href={`https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`} target="_blank" rel="noreferrer"><Route size={16} /> Itinéraire</a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-6 pb-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Avis et fiabilité marques</h2>
            <ChevronDown size={20} />
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {brandScores.map((brand) => (
              <article key={brand.brand} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900">
                <h3 className="text-lg font-semibold">{brand.brand}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{brand.summary}</p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Metric label="Fiabilité" value={brand.reliability} />
                  <Metric label="SAV" value={brand.service} />
                  <Metric label="Q/P" value={brand.value} />
                </div>
              </article>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            Les scores sont une modélisation simplifiée inspirée de retours publics, de logique statistique et de disponibilité des pièces. Ils ne remplacent pas la vérification du modèle exact avant achat.
          </p>
        </section>
      </div>
    </main>
  )
}

export default App
