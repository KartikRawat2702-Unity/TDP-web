const DATA_URL = "data/export-data.json";
const TIMEOUT_MS = 12_000;
const DEFAULT_USD_INR = 85.5;
const MAX_COMPARE = 3;
const CONTACT_EMAIL = "agriexport-data@example.com";
// Optional: paste a Formspree or Web3Forms endpoint URL here to POST directly
const FORM_ENDPOINT = "";

const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");

const categoryFilter = document.getElementById("categoryFilter");
const sortFilter = document.getElementById("sortFilter");
const yearFilter = document.getElementById("yearFilter");
const applyFiltersBtn = document.getElementById("applyFiltersBtn");
const resultCountEl = document.getElementById("resultCount");
const activeFilterChipsEl = document.getElementById("activeFilterChips");

const unitToggleEl = document.getElementById("unitToggle");
const viewToggleEl = document.getElementById("viewToggle");
const shareViewBtn = document.getElementById("shareViewBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");

const totalExportLabelEl = document.getElementById("totalExportLabel");
const totalExportEl = document.getElementById("totalExport");
const topProductEl = document.getElementById("topProduct");
const topDestinationEl = document.getElementById("topDestination");
const fastestGrowingEl = document.getElementById("fastestGrowing");
const fastestGrowingDeltaEl = document.getElementById("fastestGrowingDelta");

const metaUpdatedEl = document.getElementById("metaUpdated");
const metaSourceEl = document.getElementById("metaSource");
const metaFxRateEl = document.getElementById("metaFxRate");
const fallbackBadgeEl = document.getElementById("fallbackBadge");

const productList = document.getElementById("productList");
const tableViewWrapper = document.getElementById("tableViewWrapper");
const productTableHead = document.getElementById("productTableHead");
const productTableBody = document.getElementById("productTableBody");
const thPrimaryMetric = document.getElementById("thPrimaryMetric");
const thUnitMetric = document.getElementById("thUnitMetric");

// Comparison Studio & Tray DOM
const compareSectionEl = document.getElementById("compareSection");
const compareSubtitleEl = document.getElementById("compareSubtitle");
const compareChartCanvas = document.getElementById("compareChart");
const compareMatrixBody = document.getElementById("compareMatrixBody");
const compareClearBtn = document.getElementById("compareClearBtn");
const compareTrayEl = document.getElementById("compareTray");
const compareTrayChipsEl = document.getElementById("compareTrayChips");
const compareJumpBtn = document.getElementById("compareJumpBtn");
const compareTrayClearBtn = document.getElementById("compareTrayClearBtn");

// India ODOP Origin Map DOM
const odopMapSectionEl = document.getElementById("odopMapSection");
const indiaOdopSvg = document.getElementById("indiaOdopSvg");
const mapStateTitleEl = document.getElementById("mapStateTitle");
const mapStateMetaEl = document.getElementById("mapStateMeta");
const mapStateCommoditiesEl = document.getElementById("mapStateCommodities");
const mapStateDistrictsEl = document.getElementById("mapStateDistricts");
const mapStateGiTagsEl = document.getElementById("mapStateGiTags");
const mapFilterStateBtn = document.getElementById("mapFilterStateBtn");
const mapClearStateBtn = document.getElementById("mapClearStateBtn");

// Main Charts DOM
const exportChartTitleEl = document.getElementById("exportChartTitle");
const categoryChartTitleEl = document.getElementById("categoryChartTitle");
const countryChartTitleEl = document.getElementById("countryChartTitle");
const exportChartCanvas = document.getElementById("exportChart");
const categoryPieCanvas = document.getElementById("categoryPieChart");
const countryBarCanvas = document.getElementById("countryBarChart");

// Contact & Footer DOM
const contactForm = document.getElementById("contactForm");
const inquiryTypeEl = document.getElementById("inquiryType");
const copyInquiryBtn = document.getElementById("copyInquiryBtn");
const contactStatus = document.getElementById("contactStatus");
const footerYearEl = document.getElementById("footerYear");

// Slide-Over Intelligence Drawer DOM
const drawerBackdrop = document.getElementById("drawerBackdrop");
const intelDrawer = document.getElementById("intelDrawer");
const drawerTitleEl = document.getElementById("drawerTitle");
const drawerCategoryEl = document.getElementById("drawerCategory");
const drawerHsBadgeEl = document.getElementById("drawerHsBadge");
const drawerCopyHsBtn = document.getElementById("drawerCopyHsBtn");
const drawerSeasonEl = document.getElementById("drawerSeason");
const drawerCloseBtn = document.getElementById("drawerCloseBtn");
const drawerSummaryEl = document.getElementById("drawerSummary");
const drawerMetricsEl = document.getElementById("drawerMetrics");
const drawerSparklineTitleEl = document.getElementById("drawerSparklineTitle");
const drawerSparklineCanvas = document.getElementById("drawerSparkline");
const drawerDestinationsEl = document.getElementById("drawerDestinations");
const drawerStatesEl = document.getElementById("drawerStates");
const drawerDistrictsEl = document.getElementById("drawerDistricts");
const drawerGiSectionEl = document.getElementById("drawerGiSection");
const drawerGiTagsEl = document.getElementById("drawerGiTags");
const drawerHs6TagsEl = document.getElementById("drawerHs6Tags");
const drawerSpsNoteEl = document.getElementById("drawerSpsNote");
const drawerRodtepNoteEl = document.getElementById("drawerRodtepNote");
const drawerItpLinkEl = document.getElementById("drawerItpLink");
const drawerApedaLinkEl = document.getElementById("drawerApedaLink");

let exportChart = null;
let categoryPieChart = null;
let countryBarChart = null;
let drawerSparklineChart = null;
let compareChart = null;
let exportDataCache = null;

let currentQuery = "";
let currentCategory = "all";
let currentSortCol = "value";
let currentSortDir = "desc";
let currentYear = "";
let defaultYear = "";
let currentUnit = "usd"; // "usd" | "inr" | "mt"
let currentView = "cards"; // "cards" | "table"
let lastFilteredRows = [];
let compareList = [];
let selectedMapState = "Maharashtra";
let activeDrawerProductName = null;
let activeDrawerHsCode = "";

const CHART_PALETTE = [
  "#0a6c3e",
  "#1e88e5",
  "#f59e0b",
  "#e11d48",
  "#7c3aed",
  "#0d9488",
  "#ea580c",
  "#64748b"
];

const COMPARE_COLORS = ["#0a6c3e", "#1e88e5", "#f59e0b"];

// Geographically positioned 30-tile India cartogram (all 28 states + J&K + Ladakh)
const INDIA_STATE_TILES = [
  { code: "JK", name: "Jammu & Kashmir", districtTokens: ["J&K", "JK"], col: 2, row: 0 },
  { code: "LA", name: "Ladakh", districtTokens: ["LA"], col: 3, row: 0 },
  { code: "PB", name: "Punjab", districtTokens: ["PB"], col: 1, row: 1 },
  { code: "HP", name: "Himachal Pradesh", districtTokens: ["HP"], col: 2, row: 1 },
  { code: "UK", name: "Uttarakhand", districtTokens: ["UK"], col: 3, row: 1 },
  { code: "RJ", name: "Rajasthan", districtTokens: ["RJ"], col: 1, row: 2 },
  { code: "HR", name: "Haryana", districtTokens: ["HR"], col: 2, row: 2 },
  { code: "UP", name: "Uttar Pradesh", districtTokens: ["UP"], col: 3, row: 2 },
  { code: "BR", name: "Bihar", districtTokens: ["BR"], col: 4, row: 2 },
  { code: "SK", name: "Sikkim", districtTokens: ["SK"], col: 5, row: 2 },
  { code: "AR", name: "Arunachal Pradesh", districtTokens: ["AR"], col: 7, row: 2 },
  { code: "GJ", name: "Gujarat", districtTokens: ["GJ"], col: 0, row: 3 },
  { code: "MP", name: "Madhya Pradesh", districtTokens: ["MP"], col: 1, row: 3 },
  { code: "CG", name: "Chhattisgarh", districtTokens: ["CG"], col: 2, row: 3 },
  { code: "JH", name: "Jharkhand", districtTokens: ["JH"], col: 3, row: 3 },
  { code: "WB", name: "West Bengal", districtTokens: ["WB"], col: 4, row: 3 },
  { code: "AS", name: "Assam", districtTokens: ["AS"], col: 5, row: 3 },
  { code: "NL", name: "Nagaland", districtTokens: ["NL"], col: 6, row: 3 },
  { code: "MH", name: "Maharashtra", districtTokens: ["MH"], col: 1, row: 4 },
  { code: "TS", name: "Telangana", districtTokens: ["TS"], col: 2, row: 4 },
  { code: "OD", name: "Odisha", districtTokens: ["OD"], col: 3, row: 4 },
  { code: "ML", name: "Meghalaya", districtTokens: ["ML"], col: 5, row: 4 },
  { code: "MN", name: "Manipur", districtTokens: ["MN"], col: 6, row: 4 },
  { code: "GA", name: "Goa", districtTokens: ["GA"], col: 0, row: 5 },
  { code: "KA", name: "Karnataka", districtTokens: ["KA"], col: 1, row: 5 },
  { code: "AP", name: "Andhra Pradesh", districtTokens: ["AP"], col: 2, row: 5 },
  { code: "TR", name: "Tripura", districtTokens: ["TR"], col: 5, row: 5 },
  { code: "MZ", name: "Mizoram", districtTokens: ["MZ"], col: 6, row: 5 },
  { code: "KL", name: "Kerala", districtTokens: ["KL"], col: 1, row: 6 },
  { code: "TN", name: "Tamil Nadu", districtTokens: ["TN"], col: 2, row: 6 }
];

const MOCK = {
  stats: {
    totalExport: 16636200000,
    topProduct: "Non Basmati Rice",
    topDestination: "United Arab Emirates",
    fastestGrowing: "Buffalo Meat",
    fastestGrowingYoY: 36.7,
    financialYear: "2025-26"
  },
  products: [
    {
      id: 1,
      name: "Non Basmati Rice",
      category: "cereals",
      year: 2026,
      financialYear: "2025-26",
      value: 5864500000,
      quantity: 15044500,
      valueInrCr: 51892.3,
      yoyGrowthPct: 28.41,
      hs4: "1006",
      hs6Examples: ["100630", "100640"],
      topStates: ["Andhra Pradesh", "Telangana", "Chhattisgarh", "West Bengal"],
      odopDistricts: ["Kakinada (AP)", "Dhamtari (CG)"],
      giTags: ["Gobindobhog Rice", "Kala Namak Rice"],
      peakSeason: "Oct–Mar",
      spsNote: "Phytosanitary certificate and importing-country MRL screening required.",
      rodtepNote: "Eligible under ITC(HS) 1006 subject to active DGFT policy.",
      history: [
        { year: "2024-25", valueUsd: 4567000000, quantityMt: 11123121 },
        { year: "2025-26", valueUsd: 5864500000, quantityMt: 15044500, valueInrCr: 51892.3 }
      ],
      topDestinations: [{ country: "Benin", value: 672310000, sharePct: 11.46 }],
      desc: "Offline baseline export record for Non Basmati Rice."
    },
    {
      id: 2,
      name: "Basmati Rice",
      category: "cereals",
      year: 2026,
      financialYear: "2025-26",
      value: 5672900000,
      quantity: 6521000,
      valueInrCr: 50138.3,
      yoyGrowthPct: -2.81,
      hs4: "1006",
      hs6Examples: ["10063020"],
      topStates: ["Punjab", "Haryana", "Uttar Pradesh"],
      odopDistricts: ["Karnal (HR)", "Amritsar (PB)"],
      giTags: ["Basmati (7-State Indo-Gangetic GI)"],
      peakSeason: "Nov–Feb",
      spsNote: "Strict EU/UK MRL screening and APEDA Basmati registration required.",
      rodtepNote: "Eligible under HS 10063020.",
      history: [
        { year: "2024-25", valueUsd: 5837130000, quantityMt: 5242026 },
        { year: "2025-26", valueUsd: 5672900000, quantityMt: 6521000, valueInrCr: 50138.3 }
      ],
      topDestinations: [{ country: "Saudi Arabia", value: 942990000, sharePct: 16.62 }],
      desc: "Offline baseline export record for Basmati Rice."
    },
    {
      id: 3,
      name: "Buffalo Meat",
      category: "animal-products",
      year: 2026,
      financialYear: "2025-26",
      value: 5098800000,
      quantity: 1419700,
      valueInrCr: 45198.2,
      yoyGrowthPct: 36.7,
      hs4: "0202",
      hs6Examples: ["02023000"],
      topStates: ["Uttar Pradesh", "Maharashtra", "Punjab"],
      odopDistricts: ["Aligarh (UP)", "Unnao (UP)"],
      giTags: [],
      peakSeason: "Year-round",
      spsNote: "APEDA-registered integrated abattoir, veterinary & Halal certificates.",
      rodtepNote: "Eligible under HS 02023000.",
      history: [
        { year: "2024-25", valueUsd: 3730000000, quantityMt: 1234000 },
        { year: "2025-26", valueUsd: 5098800000, quantityMt: 1419700, valueInrCr: 45198.2 }
      ],
      topDestinations: [{ country: "Vietnam", value: 1643320000, sharePct: 32.23 }],
      desc: "Offline baseline export record for Buffalo Meat."
    }
  ],
  graph: {
    yearly: {
      years: ["2024-25", "2025-26"],
      values: [14134130000, 16636200000]
    },
    category: {
      labels: ["Cereals", "Animal Products"],
      values: [11537400000, 5098800000]
    },
    countries: {
      labels: [],
      values: []
    }
  },
  countries: [],
  meta: {
    source: "Bundled offline fallback",
    updatedAt: "",
    usedFallback: true,
    recordCount: 3,
    financialYears: ["2024-25", "2025-26"],
    latestFinancialYear: "2025-26",
    countryDataAvailable: false,
    usdInrRate: DEFAULT_USD_INR,
    usdInrSource: "default-reference"
  }
};

/* ---------------- Core Data & Formatting ---------------- */

async function loadExportData() {
  if (exportDataCache) return exportDataCache;

  try {
    const response = await fetchWithTimeout(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    exportDataCache = {
      stats: data.stats || MOCK.stats,
      products: Array.isArray(data.products) ? data.products : MOCK.products,
      graph: data.graph || MOCK.graph,
      countries: Array.isArray(data.countries) ? data.countries : [],
      meta: data.meta || { usedFallback: false }
    };
  } catch (err) {
    console.warn("Could not load generated export JSON; using bundled fallback data.", err);
    exportDataCache = MOCK;
  }

  return exportDataCache;
}

function getUsdInrRate() {
  const rate = Number(exportDataCache?.meta?.usdInrRate);
  return Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_USD_INR;
}

function usdToInrCrore(usdValue) {
  const num = Number(usdValue) || 0;
  return (num * getUsdInrRate()) / 1e7;
}

function debounce(fn, wait = 220) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), wait);
  };
}

async function fetchWithTimeout(url, opts = {}, timeout = TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal, ...opts });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

function formatCategoryLabel(slug) {
  if (!slug) return "Other";
  return String(slug)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function moneyFmt(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value ?? "-";
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toLocaleString()}`;
}

function inrCroreFmt(crores) {
  const val = Number(crores);
  if (!Number.isFinite(val)) return "-";
  if (val >= 1e5) return `₹${(val / 1e5).toFixed(2)}L Cr`;
  if (val >= 1e3) return `₹${Math.round(val).toLocaleString("en-IN")} Cr`;
  return `₹${val.toLocaleString("en-IN", { maximumFractionDigits: 1 })} Cr`;
}

function qtyFmt(quantity) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) return "N/A";
  if (qty >= 1e6) return `${(qty / 1e6).toFixed(2)}M MT`;
  if (qty >= 1e3) return `${Math.round(qty).toLocaleString()} MT`;
  return `${qty.toLocaleString(undefined, { maximumFractionDigits: 2 })} MT`;
}

function formatMetricByUnit(valueUsd, valueInrCr, quantityMt, unit = currentUnit) {
  if (unit === "inr") return inrCroreFmt(valueInrCr);
  if (unit === "mt") return qtyFmt(quantityMt);
  return moneyFmt(valueUsd);
}

function formatAxisByUnit(num, unit = currentUnit) {
  if (unit === "inr") return inrCroreFmt(num);
  if (unit === "mt") return qtyFmt(num);
  return moneyFmt(num);
}

function unitRealizationFmt(valueUsd, valueInrCr, quantityMt, unit = currentUnit) {
  const qty = Number(quantityMt);
  if (!Number.isFinite(qty) || qty <= 0) return "N/A";

  if (unit === "inr") {
    const inrPerMt = (Number(valueInrCr) * 1e7) / qty;
    if (!Number.isFinite(inrPerMt) || inrPerMt <= 0) return "N/A";
    return `₹${Math.round(inrPerMt).toLocaleString("en-IN")}/MT`;
  }

  const usdPerMt = Number(valueUsd) / qty;
  if (!Number.isFinite(usdPerMt) || usdPerMt <= 0) return "N/A";
  if (usdPerMt < 10) return `$${usdPerMt.toFixed(2)}/MT`;
  return `$${Math.round(usdPerMt).toLocaleString()}/MT`;
}

function formatYoY(yoy) {
  if (typeof yoy !== "number" || !Number.isFinite(yoy)) {
    return { text: "N/A", cls: "yoy-pill--neutral" };
  }
  const sign = yoy > 0 ? "+" : "";
  const cls = yoy > 0 ? "yoy-pill--up" : yoy < 0 ? "yoy-pill--down" : "yoy-pill--neutral";
  return { text: `${sign}${yoy.toFixed(1)}%`, cls };
}

function formatUpdatedAt(isoString) {
  if (!isoString) return "Unavailable";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short"
  }).format(parsed);
}

function getLatestYearLabel() {
  const meta = exportDataCache?.meta || {};
  if (meta.latestFinancialYear) return String(meta.latestFinancialYear);
  const years = meta.financialYears || [];
  if (years.length) return String(years[years.length - 1]);
  const prod = exportDataCache?.products?.[0];
  return String(prod?.financialYear || prod?.year || new Date().getFullYear());
}

function resolveProductForYear(product, selectedYear) {
  const history = Array.isArray(product.history) ? product.history : [];
  const latestLabel = String(product.financialYear || product.year || "");
  let valueUsd = Number(product.value) || 0;
  let quantityMt = Number(product.quantity) || 0;
  let valueInrCr = Number(product.valueInrCr) || 0;
  let yoyGrowthPct = typeof product.yoyGrowthPct === "number" ? product.yoyGrowthPct : null;
  let activeYear = latestLabel;

  if (selectedYear && history.length) {
    const idx = history.findIndex((pt) => String(pt.year) === String(selectedYear));
    if (idx !== -1) {
      const pt = history[idx];
      activeYear = String(pt.year);
      valueUsd = Number(pt.valueUsd) || 0;
      quantityMt = Number(pt.quantityMt) || 0;
      valueInrCr = Number(pt.valueInrCr) || (activeYear === latestLabel ? Number(product.valueInrCr) || 0 : 0);

      if (idx > 0 && Number(history[idx - 1].valueUsd) > 0) {
        const prev = Number(history[idx - 1].valueUsd);
        yoyGrowthPct = Number((((valueUsd - prev) / prev) * 100).toFixed(2));
      } else {
        yoyGrowthPct = null;
      }
    } else if (String(selectedYear) !== latestLabel) {
      return null;
    }
  }

  if (!valueInrCr && valueUsd > 0) {
    valueInrCr = Number(usdToInrCrore(valueUsd).toFixed(2));
  }

  const unitUsdPerMt = quantityMt > 0 ? valueUsd / quantityMt : 0;
  const topDest = Array.isArray(product.topDestinations) && product.topDestinations.length
    ? product.topDestinations[0]
    : null;

  return {
    ...product,
    activeYear,
    valueUsd,
    valueInrCr,
    quantityMt,
    unitUsdPerMt,
    yoyGrowthPct,
    hs4: product.hs4 || "",
    hs6Examples: Array.isArray(product.hs6Examples) ? product.hs6Examples : [],
    topStates: Array.isArray(product.topStates) ? product.topStates : [],
    odopDistricts: Array.isArray(product.odopDistricts) ? product.odopDistricts : [],
    giTags: Array.isArray(product.giTags) ? product.giTags : [],
    topDestinationObj: topDest,
    topDestinationName: topDest ? topDest.country : "-"
  };
}

function buildYearDataset(selectedYear) {
  const products = exportDataCache?.products || [];
  const rows = [];
  for (const product of products) {
    const resolved = resolveProductForYear(product, selectedYear);
    if (resolved && (resolved.valueUsd > 0 || resolved.quantityMt > 0)) {
      rows.push(resolved);
    }
  }

  const totalUsd = rows.reduce((sum, r) => sum + r.valueUsd, 0);
  const totalInrCr = rows.reduce((sum, r) => sum + r.valueInrCr, 0);
  const totalMt = rows.reduce((sum, r) => sum + r.quantityMt, 0);

  return rows.map((row) => ({
    ...row,
    sharePct: totalUsd > 0 ? Number(((row.valueUsd / totalUsd) * 100).toFixed(2)) : 0,
    _datasetTotals: { totalUsd, totalInrCr, totalMt }
  }));
}

/* ---------------- URL Deep-Linking ---------------- */

function syncUrlState() {
  try {
    const params = new URLSearchParams();
    if (currentQuery) params.set("q", currentQuery);
    if (currentCategory && currentCategory !== "all") params.set("cat", currentCategory);
    if (currentYear && currentYear !== defaultYear) params.set("fy", currentYear);
    if (currentUnit && currentUnit !== "usd") params.set("unit", currentUnit);
    if (currentView && currentView !== "cards") params.set("view", currentView);
    if (currentSortCol !== "value" || currentSortDir !== "desc") {
      params.set("sort", `${currentSortCol}-${currentSortDir}`);
    }
    compareList.forEach((name) => params.append("cmp", name));

    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  } catch {
    // Ignore history API restrictions on file:// origins
  }
}

function hydrateStateFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);

    const q = params.get("q");
    if (q) {
      currentQuery = q.trim();
      if (searchInput) searchInput.value = currentQuery;
    }

    const cat = params.get("cat");
    if (cat && categoryFilter && Array.from(categoryFilter.options).some((o) => o.value === cat)) {
      currentCategory = cat;
      categoryFilter.value = cat;
    }

    const fy = params.get("fy");
    if (fy && yearFilter && Array.from(yearFilter.options).some((o) => o.value === fy)) {
      currentYear = fy;
      yearFilter.value = fy;
    }

    const unit = params.get("unit");
    if (unit && ["usd", "inr", "mt"].includes(unit)) {
      currentUnit = unit;
      unitToggleEl?.querySelectorAll(".seg-btn").forEach((btn) => {
        const active = btn.dataset.unit === unit;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }

    const view = params.get("view");
    if (view && ["cards", "table"].includes(view)) {
      currentView = view;
      viewToggleEl?.querySelectorAll(".seg-btn").forEach((btn) => {
        const active = btn.dataset.view === view;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }

    const sort = params.get("sort");
    if (sort && sort.includes("-")) {
      const [col, dir] = sort.split("-");
      if (["value", "qty", "yoy", "unit", "hs", "name", "share"].includes(col) && ["asc", "desc"].includes(dir)) {
        currentSortCol = col;
        currentSortDir = dir;
        syncSortSelect();
      }
    }

    const cmpParams = params.getAll("cmp");
    if (cmpParams.length) {
      const validNames = new Set((exportDataCache?.products || []).map((p) => p.name));
      compareList = Array.from(new Set(cmpParams.filter((n) => validNames.has(n)))).slice(0, MAX_COMPARE);
    }

    const matchedTile = INDIA_STATE_TILES.find(
      (t) => t.name.toLowerCase() === currentQuery.toLowerCase()
    );
    if (matchedTile) {
      selectedMapState = matchedTile.name;
    }
  } catch {
    // Ignore malformed query strings
  }
}

/* ---------------- Explorer Rendering ---------------- */

function renderMeta(meta = {}) {
  if (metaUpdatedEl) {
    metaUpdatedEl.textContent = formatUpdatedAt(meta.updatedAt);
  }

  if (metaFxRateEl) {
    const rate = getUsdInrRate();
    const note = meta.usdInrSource === "apeda-implied" ? "APEDA implied" : "ref";
    metaFxRateEl.textContent = `₹${rate.toFixed(2)}/$ (${note})`;
  }

  if (metaSourceEl) {
    const rawSource = typeof meta.source === "string" ? meta.source.trim() : "";
    if (/^https?:\/\//i.test(rawSource)) {
      metaSourceEl.href = rawSource;
      try {
        const host = new URL(rawSource).hostname.replace(/^www\./, "");
        metaSourceEl.textContent = host.includes("apeda.gov.in") ? "APEDA AgriExchange" : host;
      } catch {
        metaSourceEl.textContent = rawSource;
      }
      metaSourceEl.removeAttribute("aria-disabled");
    } else {
      metaSourceEl.removeAttribute("href");
      metaSourceEl.textContent = rawSource || "Local Fallback Data";
      metaSourceEl.setAttribute("aria-disabled", "true");
    }
  }

  if (fallbackBadgeEl) {
    fallbackBadgeEl.hidden = !Boolean(meta.usedFallback);
  }
}

function sortRows(rows) {
  const dir = currentSortDir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (currentSortCol === "name") return a.name.localeCompare(b.name) * dir;
    if (currentSortCol === "hs") return (a.hs4 || "9999").localeCompare(b.hs4 || "9999") * dir;
    if (currentSortCol === "qty") return (a.quantityMt - b.quantityMt) * dir;
    if (currentSortCol === "unit") return (a.unitUsdPerMt - b.unitUsdPerMt) * dir;
    if (currentSortCol === "share") return (a.sharePct - b.sharePct) * dir;
    if (currentSortCol === "yoy") {
      const av = typeof a.yoyGrowthPct === "number" ? a.yoyGrowthPct : -Infinity;
      const bv = typeof b.yoyGrowthPct === "number" ? b.yoyGrowthPct : -Infinity;
      return (av - bv) * dir;
    }
    if (currentUnit === "mt") return (a.quantityMt - b.quantityMt) * dir;
    if (currentUnit === "inr") return (a.valueInrCr - b.valueInrCr) * dir;
    return (a.valueUsd - b.valueUsd) * dir;
  });
}

function getFilteredProducts() {
  const yearRows = buildYearDataset(currentYear);
  const queryLower = currentQuery.toLowerCase();

  const filtered = yearRows.filter((row) => {
    const matchesQuery =
      !queryLower ||
      (row.name || "").toLowerCase().includes(queryLower) ||
      formatCategoryLabel(row.category).toLowerCase().includes(queryLower) ||
      (row.hs4 || "").toLowerCase().includes(queryLower) ||
      row.hs6Examples.some((code) => String(code).toLowerCase().includes(queryLower)) ||
      row.topStates.some((st) => String(st).toLowerCase().includes(queryLower)) ||
      row.odopDistricts.some((dist) => String(dist).toLowerCase().includes(queryLower)) ||
      row.giTags.some((gi) => String(gi).toLowerCase().includes(queryLower)) ||
      (row.topDestinations || []).some((d) =>
        (d.country || "").toLowerCase().includes(queryLower)
      );

    const matchesCategory = currentCategory === "all" || row.category === currentCategory;
    return matchesQuery && matchesCategory;
  });

  return {
    rows: sortRows(filtered),
    datasetTotal: yearRows.length
  };
}

function clearChildren(el) {
  while (el?.firstChild) el.removeChild(el.firstChild);
}

function appendText(parent, tag, text, className = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  parent.appendChild(el);
  return el;
}

function updateResultCount(shown, total) {
  if (!resultCountEl) return;
  const noun = total === 1 ? "commodity" : "commodities";
  const fySuffix = currentYear ? ` (${currentYear})` : "";
  resultCountEl.textContent = `Showing ${shown} of ${total} ${noun}${fySuffix}`;
}

function renderActiveFilterChips() {
  if (!activeFilterChipsEl) return;
  clearChildren(activeFilterChipsEl);

  const chips = [];
  if (currentCategory !== "all") {
    chips.push({
      label: `Category: ${formatCategoryLabel(currentCategory)}`,
      onClear: () => {
        currentCategory = "all";
        if (categoryFilter) categoryFilter.value = "all";
        renderActiveView();
        createCharts();
      }
    });
  }
  if (currentQuery) {
    chips.push({
      label: `Filter: "${currentQuery}"`,
      onClear: () => {
        currentQuery = "";
        if (searchInput) searchInput.value = "";
        renderActiveView();
        renderOdopMap();
        createCharts();
      }
    });
  }
  if (currentYear && defaultYear && currentYear !== defaultYear) {
    chips.push({
      label: `FY: ${currentYear}`,
      onClear: () => {
        currentYear = defaultYear;
        if (yearFilter) yearFilter.value = defaultYear;
        renderStats(false);
        renderActiveView();
        renderOdopMap();
        renderComparisonStudio();
        createCharts();
      }
    });
  }

  chips.forEach(({ label, onClear }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-chip";
    btn.textContent = `${label} ×`;
    btn.addEventListener("click", onClear);
    activeFilterChipsEl.appendChild(btn);
  });
}

function updateTableHeaderLabels() {
  const primaryText =
    currentUnit === "inr"
      ? "Export Value (₹ Cr)"
      : currentUnit === "mt"
        ? "Volume (MT)"
        : "Export Value (USD)";
  const unitText = currentUnit === "inr" ? "Unit Value (₹/MT)" : "Unit Value ($/MT)";

  if (thPrimaryMetric) thPrimaryMetric.childNodes[0].nodeValue = `${primaryText} `;
  if (thUnitMetric) thUnitMetric.childNodes[0].nodeValue = `${unitText} `;

  productTableHead?.querySelectorAll(".th-sort").forEach((btn) => {
    const col = btn.dataset.sortCol;
    const icon = btn.querySelector(".sort-icon");
    const isActive = col === currentSortCol;
    btn.classList.toggle("is-sorted", isActive);
    if (icon) {
      icon.textContent = isActive ? (currentSortDir === "asc" ? "▲" : "▼") : "";
    }
  });
}

function renderCards(rows) {
  clearChildren(productList);

  if (!rows.length) {
    appendText(
      productList,
      "p",
      "No commodities match your active search or filters.",
      "empty-state"
    );
    return;
  }

  rows.forEach((row) => {
    const isCompared = compareList.includes(row.name);
    const card = document.createElement("article");
    card.className = `card product-card product-card--interactive fade-in${isCompared ? " is-compared" : ""}`;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Inspect intelligence profile for ${row.name}`);

    const openHandler = () => openIntelligenceDrawer(row.name);
    card.addEventListener("click", openHandler);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openHandler();
      }
    });

    const cardHeader = document.createElement("div");
    cardHeader.className = "product-card__header";
    appendText(cardHeader, "h3", row.name || "-");
    appendText(cardHeader, "span", formatCategoryLabel(row.category), "category-pill");
    card.appendChild(cardHeader);

    const badgeRow = document.createElement("div");
    badgeRow.className = "product-card__badges";
    if (row.hs4) appendText(badgeRow, "span", `HS ${row.hs4}`, "hs-pill");
    const yoyInfo = formatYoY(row.yoyGrowthPct);
    appendText(badgeRow, "span", `YoY: ${yoyInfo.text}`, `yoy-pill ${yoyInfo.cls}`);
    appendText(badgeRow, "span", `Share: ${row.sharePct.toFixed(1)}%`, "share-pill");
    if (row.giTags.length) appendText(badgeRow, "span", `GI • ${row.giTags.length}`, "gi-pill");
    card.appendChild(badgeRow);

    const metricsGrid = document.createElement("dl");
    metricsGrid.className = "product-metrics";

    const primaryLabel =
      currentUnit === "inr"
        ? "Value (₹ Cr)"
        : currentUnit === "mt"
          ? "Volume (MT)"
          : "Export Value";
    const secondaryLabel = currentUnit === "mt" ? "Value (USD)" : "Volume";
    const secondaryVal =
      currentUnit === "mt" ? moneyFmt(row.valueUsd) : qtyFmt(row.quantityMt);

    [
      {
        label: primaryLabel,
        val: formatMetricByUnit(row.valueUsd, row.valueInrCr, row.quantityMt),
        strong: true
      },
      { label: secondaryLabel, val: secondaryVal, strong: false },
      {
        label: currentUnit === "inr" ? "Unit (₹/MT)" : "Unit ($/MT)",
        val: unitRealizationFmt(row.valueUsd, row.valueInrCr, row.quantityMt),
        strong: false
      }
    ].forEach(({ label, val, strong }) => {
      const cell = document.createElement("div");
      cell.className = "metric-cell";
      appendText(cell, "dt", label);
      appendText(cell, "dd", val, strong ? "metric-val--primary" : "");
      metricsGrid.appendChild(cell);
    });

    card.appendChild(metricsGrid);

    const originPreview = row.topStates.length
      ? `Origins: ${row.topStates.slice(0, 2).join(", ")}${row.topStates.length > 2 ? ` +${row.topStates.length - 2}` : ""}`
      : `FY ${row.activeYear}`;

    const footerRow = document.createElement("div");
    footerRow.className = "product-card__footer";
    appendText(footerRow, "span", originPreview, "product-card__meta");

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "card-footer-actions";

    const cmpBtn = document.createElement("button");
    cmpBtn.type = "button";
    cmpBtn.className = `btn-compare${isCompared ? " is-selected" : ""}`;
    cmpBtn.textContent = isCompared ? "✓ Compare" : "+ Compare";
    cmpBtn.disabled = !isCompared && compareList.length >= MAX_COMPARE;
    cmpBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleCompare(row.name);
    });
    actionsWrap.appendChild(cmpBtn);

    appendText(actionsWrap, "span", "Details →", "card-cta");
    footerRow.appendChild(actionsWrap);
    card.appendChild(footerRow);

    productList.appendChild(card);
  });
}

function renderTable(rows) {
  clearChildren(productTableBody);
  updateTableHeaderLabels();

  if (!rows.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 9;
    td.className = "table-empty";
    td.textContent = "No commodities match your active search or filters.";
    tr.appendChild(td);
    productTableBody.appendChild(tr);
    return;
  }

  rows.forEach((row) => {
    const isCompared = compareList.includes(row.name);
    const tr = document.createElement("tr");
    tr.className = `table-row--interactive${isCompared ? " is-compared" : ""}`;
    tr.tabIndex = 0;

    const openHandler = () => openIntelligenceDrawer(row.name);
    tr.addEventListener("click", openHandler);
    tr.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openHandler();
      }
    });

    const cmpTd = document.createElement("td");
    cmpTd.className = "col-compare";
    const cmpBtn = document.createElement("button");
    cmpBtn.type = "button";
    cmpBtn.className = `btn-compare btn-compare--icon${isCompared ? " is-selected" : ""}`;
    cmpBtn.textContent = isCompared ? "✓" : "+";
    cmpBtn.title = isCompared ? `Remove ${row.name} from comparison` : `Add ${row.name} to comparison`;
    cmpBtn.disabled = !isCompared && compareList.length >= MAX_COMPARE;
    cmpBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleCompare(row.name);
    });
    cmpTd.appendChild(cmpBtn);
    tr.appendChild(cmpTd);

    const nameTd = document.createElement("td");
    appendText(nameTd, "div", row.name, "table-commodity-name");
    const subText = row.giTags.length
      ? `${formatCategoryLabel(row.category)} • GI Tagged`
      : formatCategoryLabel(row.category);
    appendText(nameTd, "span", subText, "table-category-sub");
    tr.appendChild(nameTd);

    const hsTd = document.createElement("td");
    appendText(hsTd, "span", row.hs4 ? `HS ${row.hs4}` : "—", "hs-pill");
    tr.appendChild(hsTd);

    appendText(
      tr,
      "td",
      formatMetricByUnit(row.valueUsd, row.valueInrCr, row.quantityMt),
      "num metric-val--primary"
    );
    appendText(tr, "td", qtyFmt(row.quantityMt), "num");
    appendText(
      tr,
      "td",
      unitRealizationFmt(row.valueUsd, row.valueInrCr, row.quantityMt),
      "num"
    );

    const yoyTd = document.createElement("td");
    yoyTd.className = "num";
    const yoyInfo = formatYoY(row.yoyGrowthPct);
    appendText(yoyTd, "span", yoyInfo.text, `yoy-pill ${yoyInfo.cls}`);
    tr.appendChild(yoyTd);

    appendText(tr, "td", `${row.sharePct.toFixed(2)}%`, "num");

    const marketText = row.topDestinationObj
      ? `${row.topDestinationObj.country} (${row.topDestinationObj.sharePct}%)`
      : "—";
    appendText(tr, "td", marketText, "table-market-cell");

    productTableBody.appendChild(tr);
  });
}

function renderActiveView() {
  const { rows, datasetTotal } = getFilteredProducts();
  lastFilteredRows = rows;
  updateResultCount(rows.length, datasetTotal);
  renderActiveFilterChips();
  syncUrlState();

  if (currentView === "table") {
    productList.hidden = true;
    tableViewWrapper.hidden = false;
    renderTable(rows);
  } else {
    tableViewWrapper.hidden = true;
    productList.hidden = false;
    renderCards(rows);
  }

  if (activeDrawerProductName && !intelDrawer.hidden) {
    renderDrawerContent(activeDrawerProductName);
  }
}

/* ---------------- Side-by-Side Comparison Studio ---------------- */

function toggleCompare(productName) {
  const idx = compareList.indexOf(productName);
  if (idx !== -1) {
    compareList.splice(idx, 1);
  } else if (compareList.length < MAX_COMPARE) {
    compareList.push(productName);
  }
  renderActiveView();
  renderComparisonStudio();
}

function clearComparison() {
  compareList = [];
  renderActiveView();
  renderComparisonStudio();
}

function renderComparisonStudio() {
  const yearRows = buildYearDataset(currentYear);
  const selectedRows = compareList
    .map((name) => yearRows.find((r) => r.name === name))
    .filter(Boolean);

  // Sticky bottom tray
  if (!selectedRows.length) {
    compareTrayEl.hidden = true;
    compareSectionEl.hidden = true;
    document.body.classList.remove("has-compare-tray");
    compareChart?.destroy();
    compareChart = null;
    return;
  }

  compareTrayEl.hidden = false;
  compareSectionEl.hidden = false;
  document.body.classList.add("has-compare-tray");

  clearChildren(compareTrayChipsEl);
  selectedRows.forEach((row, i) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tray-chip";
    chip.style.borderLeftColor = COMPARE_COLORS[i % COMPARE_COLORS.length];
    chip.textContent = `${row.name} ×`;
    chip.addEventListener("click", () => toggleCompare(row.name));
    compareTrayChipsEl.appendChild(chip);
  });

  const unitLabel =
    currentUnit === "inr" ? "INR Crore" : currentUnit === "mt" ? "Volume (MT)" : "USD";
  compareSubtitleEl.textContent =
    selectedRows.length === 1
      ? `Comparing 1 commodity in ${unitLabel} (FY ${currentYear}). Select 1–2 more items in the Explorer for side-by-side benchmarking.`
      : `Benchmarking ${selectedRows.length} commodities across ${unitLabel} and physical realization (FY ${currentYear}).`;

  // Multi-series Chart.js line chart
  const years = exportDataCache?.meta?.financialYears?.length
    ? exportDataCache.meta.financialYears
    : Array.from(
        new Set(selectedRows.flatMap((r) => (r.history || []).map((pt) => pt.year)))
      ).sort();

  compareChart?.destroy();
  compareChart = null;

  if (typeof Chart !== "undefined" && compareChartCanvas && years.length) {
    clearChartFallback(compareChartCanvas);
    const ctx = compareChartCanvas.getContext("2d");
    if (ctx) {
      const datasets = selectedRows.map((row, i) => {
        const color = COMPARE_COLORS[i % COMPARE_COLORS.length];
        const historyMap = new Map((row.history || []).map((pt) => [String(pt.year), pt]));
        const series = years.map((yr) => {
          const pt = historyMap.get(String(yr));
          if (!pt) return null;
          if (currentUnit === "mt") return Number(pt.quantityMt) || 0;
          if (currentUnit === "inr") return Number(pt.valueInrCr) || usdToInrCrore(pt.valueUsd);
          return Number(pt.valueUsd) || 0;
        });

        return {
          label: row.name,
          data: series,
          borderColor: color,
          backgroundColor: `${color}22`,
          fill: false,
          tension: 0.25,
          borderWidth: 3,
          pointRadius: 5,
          pointBackgroundColor: color
        };
      });

      compareChart = new Chart(ctx, {
        type: "line",
        data: { labels: years, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { position: "bottom", labels: { padding: 14 } },
            tooltip: {
              callbacks: {
                label: (c) => ` ${c.dataset.label}: ${formatAxisByUnit(Number(c.parsed.y))}`
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { callback: (v) => formatAxisByUnit(Number(v)) }
            }
          }
        }
      });
    }
  }

  // Side-by-Side Comparison Matrix
  clearChildren(compareMatrixBody);

  const headerRow = document.createElement("tr");
  headerRow.className = "compare-matrix-head";
  appendText(headerRow, "th", "Metric");
  selectedRows.forEach((row, i) => {
    const th = document.createElement("th");
    const swatch = document.createElement("span");
    swatch.className = "compare-dot";
    swatch.style.background = COMPARE_COLORS[i % COMPARE_COLORS.length];
    th.appendChild(swatch);
    th.appendChild(document.createTextNode(row.name));
    headerRow.appendChild(th);
  });
  compareMatrixBody.appendChild(headerRow);

  const metricSpecs = [
    {
      label: currentUnit === "inr" ? "Export Value (₹ Cr)" : currentUnit === "mt" ? "Volume (MT)" : "Export Value (USD)",
      render: (r) => formatMetricByUnit(r.valueUsd, r.valueInrCr, r.quantityMt)
    },
    { label: "Export Value (USD)", render: (r) => moneyFmt(r.valueUsd) },
    { label: "Export Value (INR Cr)", render: (r) => inrCroreFmt(r.valueInrCr) },
    { label: "Physical Volume (MT)", render: (r) => qtyFmt(r.quantityMt) },
    {
      label: currentUnit === "inr" ? "Unit Realization (₹/MT)" : "Unit Realization ($/MT)",
      render: (r) => unitRealizationFmt(r.valueUsd, r.valueInrCr, r.quantityMt)
    },
    { label: "YoY Growth %", render: (r) => formatYoY(r.yoyGrowthPct).text },
    { label: "APEDA Basket Share", render: (r) => `${r.sharePct.toFixed(2)}%` },
    { label: "ITC (HS-4)", render: (r) => (r.hs4 ? `HS ${r.hs4}` : "—") },
    {
      label: "Top Importing Market",
      render: (r) => (r.topDestinationObj ? `${r.topDestinationObj.country} (${r.topDestinationObj.sharePct}%)` : "—")
    },
    {
      label: "Key Producing States",
      render: (r) => (r.topStates.length ? r.topStates.slice(0, 3).join(", ") : "—")
    },
    {
      label: "GI Tags",
      render: (r) => (r.giTags.length ? r.giTags.join(", ") : "None listed")
    },
    { label: "Peak Export Season", render: (r) => r.peakSeason || "Year-round" }
  ];

  metricSpecs.forEach(({ label, render }) => {
    const tr = document.createElement("tr");
    appendText(tr, "td", label, "compare-metric-key");
    selectedRows.forEach((row) => {
      appendText(tr, "td", render(row));
    });
    compareMatrixBody.appendChild(tr);
  });
}

/* ---------------- Interactive India ODOP Origin Map ---------------- */

function getMapIntensityFill(count) {
  if (count >= 13) return "#064e3b";
  if (count >= 8) return "#0a6c3e";
  if (count >= 4) return "#2e9e68";
  if (count >= 1) return "#86d5ab";
  return "#e2e8f0";
}

function buildStateStatsIndex() {
  const yearRows = buildYearDataset(currentYear);
  const index = new Map();

  INDIA_STATE_TILES.forEach((tile) => {
    const linked = yearRows.filter((row) =>
      row.topStates.some((st) => st.toLowerCase() === tile.name.toLowerCase())
    );

    const districts = new Set();
    const giSet = new Set();
    linked.forEach((row) => {
      row.odopDistricts.forEach((dist) => {
        const matchesState = tile.districtTokens.some((tok) =>
          dist.toUpperCase().includes(`(${tok.toUpperCase()}`)
        );
        if (matchesState) districts.add(dist);
      });
      row.giTags.forEach((tag) => giSet.add(tag));
    });

    const totalUsd = linked.reduce((sum, r) => sum + r.valueUsd, 0);
    index.set(tile.name, {
      tile,
      commodities: linked.sort((a, b) => b.valueUsd - a.valueUsd),
      count: linked.length,
      totalUsd,
      districts: Array.from(districts),
      giTags: Array.from(giSet)
    });
  });

  return index;
}

function renderOdopMap() {
  if (!indiaOdopSvg) return;
  const statsIndex = buildStateStatsIndex();
  const SVG_NS = "[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)";

  clearChildren(indiaOdopSvg);

  const tileSize = 58;
  const gap = 8;
  const padX = 24;
  const padY = 20;

  INDIA_STATE_TILES.forEach((tile) => {
    const info = statsIndex.get(tile.name);
    const count = info?.count || 0;
    const isSelected = selectedMapState === tile.name;
    const isFiltered = currentQuery.toLowerCase() === tile.name.toLowerCase();

    const x = padX + tile.col * (tileSize + gap);
    const y = padY + tile.row * (tileSize + gap);

    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("class", `state-tile${isSelected ? " is-selected" : ""}${isFiltered ? " is-filtered" : ""}`);
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", `${tile.name}: ${count} linked APEDA commodities`);

    const selectHandler = () => {
      selectedMapState = tile.name;
      renderOdopMap();
    };
    g.addEventListener("click", selectHandler);
    g.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectHandler();
      }
    });

    const titleEl = document.createElementNS(SVG_NS, "title");
    titleEl.textContent = `${tile.name} — ${count} linked APEDA commodities`;
    g.appendChild(titleEl);

    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", String(x));
    rect.setAttribute("y", String(y));
    rect.setAttribute("width", String(tileSize));
    rect.setAttribute("height", String(tileSize));
    rect.setAttribute("rx", "10");
    rect.setAttribute("fill", getMapIntensityFill(count));
    rect.setAttribute("stroke", isSelected ? "#f59e0b" : isFiltered ? "#111827" : "#ffffff");
    rect.setAttribute("stroke-width", isSelected ? "3.5" : isFiltered ? "2.5" : "1.5");
    g.appendChild(rect);

    const textColor = count >= 4 ? "#ffffff" : "#1e293b";

    const codeText = document.createElementNS(SVG_NS, "text");
    codeText.setAttribute("x", String(x + tileSize / 2));
    codeText.setAttribute("y", String(y + 26));
    codeText.setAttribute("text-anchor", "middle");
    codeText.setAttribute("fill", textColor);
    codeText.setAttribute("font-size", "14");
    codeText.setAttribute("font-weight", "700");
    codeText.textContent = tile.code;
    g.appendChild(codeText);

    const countText = document.createElementNS(SVG_NS, "text");
    countText.setAttribute("x", String(x + tileSize / 2));
    countText.setAttribute("y", String(y + 44));
    countText.setAttribute("text-anchor", "middle");
    countText.setAttribute("fill", count >= 4 ? "rgba(255,255,255,0.88)" : "#475569");
    countText.setAttribute("font-size", "11");
    countText.setAttribute("font-weight", "600");
    countText.textContent = count > 0 ? `${count} items` : "—";
    g.appendChild(countText);

    indiaOdopSvg.appendChild(g);
  });

  renderOdopSpotlight(statsIndex.get(selectedMapState));
}

function renderOdopSpotlight(stateInfo) {
  if (!stateInfo) return;

  mapStateTitleEl.textContent = stateInfo.tile.name;
  mapStateMetaEl.textContent =
    stateInfo.count > 0
      ? `${stateInfo.count} linked APEDA commodities • Combined national export baskets: ${moneyFmt(stateInfo.totalUsd)} (FY ${currentYear})`
      : "No major APEDA scheduled commodity clusters mapped in the current baseline for this state/UT.";

  mapFilterStateBtn.hidden = stateInfo.count === 0;
  mapFilterStateBtn.textContent = `Filter Explorer by ${stateInfo.tile.code}`;
  mapClearStateBtn.hidden = currentQuery.toLowerCase() !== stateInfo.tile.name.toLowerCase();

  clearChildren(mapStateCommoditiesEl);
  if (!stateInfo.commodities.length) {
    appendText(
      mapStateCommoditiesEl,
      "p",
      "Select a highlighted state tile (e.g., Maharashtra, Gujarat, Rajasthan, Punjab, Uttar Pradesh, Andhra Pradesh) to inspect its linked export hubs.",
      "drawer-empty-note"
    );
  } else {
    stateInfo.commodities.slice(0, 6).forEach((row) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spotlight-item-btn";
      btn.addEventListener("click", () => openIntelligenceDrawer(row.name));

      const left = document.createElement("span");
      left.className = "spotlight-item-name";
      left.textContent = row.name;

      const right = document.createElement("span");
      right.className = "spotlight-item-val";
      right.textContent = formatMetricByUnit(row.valueUsd, row.valueInrCr, row.quantityMt);

      btn.appendChild(left);
      btn.appendChild(right);
      mapStateCommoditiesEl.appendChild(btn);
    });
  }

  clearChildren(mapStateDistrictsEl);
  if (stateInfo.districts.length) {
    stateInfo.districts.forEach((d) => {
      appendText(mapStateDistrictsEl, "span", d, "origin-pill origin-pill--district");
    });
  } else {
    appendText(mapStateDistrictsEl, "span", "State-wide sourcing belt", "drawer-empty-note");
  }

  clearChildren(mapStateGiTagsEl);
  if (stateInfo.giTags.length) {
    stateInfo.giTags.slice(0, 8).forEach((tag) => {
      appendText(mapStateGiTagsEl, "span", tag, "gi-pill gi-pill--lg");
    });
  } else {
    appendText(mapStateGiTagsEl, "span", "No GI tags recorded on linked items", "drawer-empty-note");
  }
}

/* ---------------- Slide-Over Intelligence Drawer ---------------- */

function openIntelligenceDrawer(productName) {
  activeDrawerProductName = productName;
  renderDrawerContent(productName);

  drawerBackdrop.hidden = false;
  intelDrawer.hidden = false;
  requestAnimationFrame(() => {
    drawerBackdrop.classList.add("is-open");
    intelDrawer.classList.add("is-open");
  });
  document.body.classList.add("drawer-open");
  drawerCloseBtn?.focus();
}

function closeIntelligenceDrawer() {
  drawerBackdrop.classList.remove("is-open");
  intelDrawer.classList.remove("is-open");
  document.body.classList.remove("drawer-open");

  drawerSparklineChart?.destroy();
  drawerSparklineChart = null;
  activeDrawerProductName = null;

  setTimeout(() => {
    if (!intelDrawer.classList.contains("is-open")) {
      drawerBackdrop.hidden = true;
      intelDrawer.hidden = true;
    }
  }, 220);
}

function renderDrawerSparkline(row) {
  const history = Array.isArray(row.history) ? row.history : [];
  const unitLabel =
    currentUnit === "inr" ? "INR Crore" : currentUnit === "mt" ? "Volume (MT)" : "USD";

  if (drawerSparklineTitleEl) {
    drawerSparklineTitleEl.textContent = `${history.length || 1}-Year Export Trend (${unitLabel})`;
  }

  drawerSparklineChart?.destroy();
  drawerSparklineChart = null;

  if (typeof Chart === "undefined" || !history.length || !drawerSparklineCanvas) {
    renderChartFallback(drawerSparklineCanvas, "Multi-year trend chart unavailable.");
    return;
  }

  clearChartFallback(drawerSparklineCanvas);
  const ctx = drawerSparklineCanvas.getContext("2d");
  if (!ctx) return;

  const labels = history.map((pt) => pt.year);
  const values = history.map((pt) => {
    if (currentUnit === "mt") return Number(pt.quantityMt) || 0;
    if (currentUnit === "inr") return Number(pt.valueInrCr) || usdToInrCrore(pt.valueUsd);
    return Number(pt.valueUsd) || 0;
  });

  drawerSparklineChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: row.name,
        data: values,
        borderColor: "#0a6c3e",
        backgroundColor: "rgba(10, 108, 62, 0.14)",
        fill: true,
        tension: 0.25,
        pointRadius: 5,
        pointBackgroundColor: "#0a6c3e"
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => ` ${formatAxisByUnit(Number(c.parsed.y))}`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: false,
          ticks: {
            maxTicksLimit: 4,
            callback: (v) => formatAxisByUnit(Number(v))
          }
        }
      }
    }
  });
}

function renderDrawerContent(productName) {
  const yearRows = buildYearDataset(currentYear);
  const row = yearRows.find((r) => r.name === productName);
  if (!row) return;

  activeDrawerHsCode = row.hs4 || "";
  drawerTitleEl.textContent = row.name;
  drawerCategoryEl.textContent = formatCategoryLabel(row.category);
  drawerHsBadgeEl.textContent = row.hs4 ? `HS ${row.hs4}` : "HS N/A";
  drawerCopyHsBtn.hidden = !row.hs4;
  drawerSeasonEl.textContent = row.peakSeason
    ? `FY ${row.activeYear} • Peak Export Window: ${row.peakSeason}`
    : `FY ${row.activeYear}`;
  drawerSummaryEl.textContent = row.desc || "";

  clearChildren(drawerMetricsEl);
  const yoyInfo = formatYoY(row.yoyGrowthPct);
  [
    {
      label: currentUnit === "inr" ? "Export Value (₹ Cr)" : currentUnit === "mt" ? "Volume (MT)" : "Export Value (USD)",
      val: formatMetricByUnit(row.valueUsd, row.valueInrCr, row.quantityMt),
      cls: "metric-val--primary"
    },
    { label: "Physical Volume", val: qtyFmt(row.quantityMt), cls: "" },
    {
      label: currentUnit === "inr" ? "Unit Value (₹/MT)" : "Unit Value ($/MT)",
      val: unitRealizationFmt(row.valueUsd, row.valueInrCr, row.quantityMt),
      cls: ""
    },
    { label: "YoY Change", val: yoyInfo.text, cls: yoyInfo.cls },
    { label: "Basket Share", val: `${row.sharePct.toFixed(2)}%`, cls: "" },
    { label: "INR Equivalent", val: inrCroreFmt(row.valueInrCr), cls: "" }
  ].forEach(({ label, val, cls }) => {
    const box = document.createElement("div");
    box.className = "drawer-metric-box";
    appendText(box, "span", label, "drawer-metric-label");
    appendText(box, "strong", val, `drawer-metric-val ${cls}`);
    drawerMetricsEl.appendChild(box);
  });

  renderDrawerSparkline(row);

  clearChildren(drawerDestinationsEl);
  const dests = Array.isArray(row.topDestinations) ? row.topDestinations : [];
  if (!dests.length) {
    appendText(
      drawerDestinationsEl,
      "p",
      "APEDA's Analytical Report publishes top-5 country splits for major flagship products; detailed country lines for this item are available on APEDA AgriExchange.",
      "drawer-empty-note"
    );
  } else {
    const maxShare = Math.max(...dests.map((d) => Number(d.sharePct) || 0), 1);
    dests.forEach((dest) => {
      const item = document.createElement("div");
      item.className = "dest-row";

      const topLine = document.createElement("div");
      topLine.className = "dest-row__top";
      appendText(topLine, "span", dest.country, "dest-country");
      const valText =
        currentUnit === "inr"
          ? inrCroreFmt(usdToInrCrore(dest.value))
          : moneyFmt(dest.value);
      appendText(topLine, "span", `${valText} (${dest.sharePct}%)`, "dest-val");
      item.appendChild(topLine);

      const barTrack = document.createElement("div");
      barTrack.className = "dest-bar-track";
      const barFill = document.createElement("div");
      barFill.className = "dest-bar-fill";
      barFill.style.width = `${Math.min(100, Math.max(6, ((Number(dest.sharePct) || 0) / maxShare) * 100))}%`;
      barTrack.appendChild(barFill);
      item.appendChild(barTrack);

      drawerDestinationsEl.appendChild(item);
    });
  }

  clearChildren(drawerStatesEl);
  if (row.topStates.length) {
    row.topStates.forEach((stateName) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "origin-pill origin-pill--state";
      btn.textContent = stateName;
      btn.title = `Filter Explorer by ${stateName}`;
      btn.addEventListener("click", () => {
        selectedMapState = stateName;
        applySearchFilterFromCrossAction(stateName);
        closeIntelligenceDrawer();
      });
      drawerStatesEl.appendChild(btn);
    });
  } else {
    appendText(drawerStatesEl, "span", "Pan-India sourcing", "drawer-empty-note");
  }

  clearChildren(drawerDistrictsEl);
  if (row.odopDistricts.length) {
    row.odopDistricts.forEach((district) => {
      appendText(drawerDistrictsEl, "span", district, "origin-pill origin-pill--district");
    });
  } else {
    appendText(drawerDistrictsEl, "span", "Multiple APEDA export clusters", "drawer-empty-note");
  }

  clearChildren(drawerGiTagsEl);
  if (row.giTags.length) {
    drawerGiSectionEl.hidden = false;
    row.giTags.forEach((tag) => {
      appendText(drawerGiTagsEl, "span", tag, "gi-pill gi-pill--lg");
    });
  } else {
    drawerGiSectionEl.hidden = true;
  }

  clearChildren(drawerHs6TagsEl);
  if (row.hs6Examples.length) {
    row.hs6Examples.forEach((code) => {
      appendText(drawerHs6TagsEl, "code", code, "hs-code-chip");
    });
  } else if (row.hs4) {
    appendText(drawerHs6TagsEl, "code", `${row.hs4}xx`, "hs-code-chip");
  } else {
    appendText(drawerHs6TagsEl, "span", "Verify on Indian Trade Portal", "drawer-empty-note");
  }

  drawerSpsNoteEl.textContent =
    row.spsNote || "Verify phytosanitary and destination MRL requirements prior to shipment.";
  drawerRodtepNoteEl.textContent =
    row.rodtepNote || "Check current DGFT RoDTEP appendix rates for the applicable 8-digit ITC(HS) code.";

  drawerItpLinkEl.href = "[https://www.indiantradeportal.in/vs.jsp?lang=0&id=0,25,857,3901](https://www.indiantradeportal.in/vs.jsp?lang=0&id=0,25,857,3901)";
  drawerApedaLinkEl.href = "[https://agriexchange.apeda.gov.in/India/ExportSummery/Index](https://agriexchange.apeda.gov.in/India/ExportSummery/Index)";
}

function applySearchFilterFromCrossAction(queryTerm) {
  currentQuery = queryTerm;
  if (searchInput) searchInput.value = queryTerm;
  renderActiveView();
  renderOdopMap();
  createCharts();
  document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------- KPIs & Interactive Charts ---------------- */

function animateCounter(el, toValue, formatter = (value) => value, duration = 650) {
  if (!el) return;
  const end = Number(toValue) || 0;
  const frames = 36;
  let frame = 0;

  const timer = setInterval(() => {
    frame += 1;
    const progress = Math.min(frame / frames, 1);
    el.textContent = formatter(end * progress);
    if (progress === 1) {
      el.textContent = formatter(end);
      clearInterval(timer);
    }
  }, duration / frames);
}

function renderStats(animate = true) {
  const data = exportDataCache;
  if (!data) return;

  renderMeta(data.meta);
  const yearRows = buildYearDataset(currentYear);
  const totals = yearRows[0]?._datasetTotals || {
    totalUsd: data.stats?.totalExport || 0,
    totalInrCr: usdToInrCrore(data.stats?.totalExport || 0),
    totalMt: 0
  };

  let kpiVal = totals.totalUsd;
  let kpiFormatter = moneyFmt;
  let kpiLabel = `Total Exports (${currentYear || getLatestYearLabel()})`;

  if (currentUnit === "inr") {
    kpiVal = totals.totalInrCr;
    kpiFormatter = inrCroreFmt;
    kpiLabel = `Total Exports in INR (${currentYear || getLatestYearLabel()})`;
  } else if (currentUnit === "mt") {
    kpiVal = totals.totalMt;
    kpiFormatter = qtyFmt;
    kpiLabel = `Total Export Volume (${currentYear || getLatestYearLabel()})`;
  }

  if (totalExportLabelEl) totalExportLabelEl.textContent = kpiLabel;
  if (animate) {
    animateCounter(totalExportEl, kpiVal, kpiFormatter, 650);
  } else if (totalExportEl) {
    totalExportEl.textContent = kpiFormatter(kpiVal);
  }

  const sortedByVal = [...yearRows].sort((a, b) => b.valueUsd - a.valueUsd);
  topProductEl.textContent = sortedByVal[0]?.name || data.stats?.topProduct || "-";
  topDestinationEl.textContent = data.stats?.topDestination || "Unavailable";

  const yoyCandidates = yearRows.filter((row) => {
    if (typeof row.yoyGrowthPct !== "number") return false;
    const hist = row.history || [];
    const idx = hist.findIndex((pt) => String(pt.year) === String(row.activeYear));
    const prevUsd = idx > 0 ? Number(hist[idx - 1].valueUsd) : 0;
    return prevUsd >= 50_000_000;
  });

  if (yoyCandidates.length) {
    const fastest = yoyCandidates.reduce((best, cur) =>
      cur.yoyGrowthPct > best.yoyGrowthPct ? cur : best
    );
    fastestGrowingEl.textContent = fastest.name;
    const info = formatYoY(fastest.yoyGrowthPct);
    fastestGrowingDeltaEl.textContent = `${info.text} YoY`;
    fastestGrowingDeltaEl.className = `stat-sub ${info.cls}`;
  } else if (currentYear === getLatestYearLabel() && data.stats?.fastestGrowing) {
    fastestGrowingEl.textContent = data.stats.fastestGrowing;
    const yoyVal = data.stats.fastestGrowingYoY;
    fastestGrowingDeltaEl.textContent =
      typeof yoyVal === "number" ? `+${yoyVal.toFixed(1)}% YoY` : "";
    fastestGrowingDeltaEl.className = "stat-sub";
  } else {
    fastestGrowingEl.textContent = "N/A (Base Year)";
    fastestGrowingDeltaEl.textContent = "Select a later FY for YoY";
    fastestGrowingDeltaEl.className = "stat-sub";
  }
}

function renderChartFallback(canvas, message) {
  if (!canvas?.parentElement) return;
  const existing = canvas.parentElement.querySelector(".chart-fallback");
  if (existing) {
    existing.textContent = message;
    return;
  }
  canvas.hidden = true;
  const fallback = document.createElement("p");
  fallback.className = "chart-fallback";
  fallback.textContent = message;
  canvas.parentElement.appendChild(fallback);
}

function clearChartFallback(canvas) {
  if (!canvas?.parentElement) return;
  canvas.hidden = false;
  canvas.parentElement.querySelector(".chart-fallback")?.remove();
}

function buildYearlyChartSeries() {
  const products = exportDataCache?.products || [];
  const years = exportDataCache?.meta?.financialYears?.length
    ? exportDataCache.meta.financialYears
    : exportDataCache?.graph?.yearly?.years || [];

  if (!years.length) return { labels: [], values: [] };

  const totalsByYear = new Map(years.map((yr) => [String(yr), 0]));
  let usedHistory = false;

  products.forEach((product) => {
    if (currentCategory !== "all" && product.category !== currentCategory) return;
    const history = Array.isArray(product.history) ? product.history : [];
    history.forEach((pt) => {
      const key = String(pt.year);
      if (!totalsByYear.has(key)) return;
      usedHistory = true;
      const addVal =
        currentUnit === "mt"
          ? Number(pt.quantityMt) || 0
          : currentUnit === "inr"
            ? Number(pt.valueInrCr) || usdToInrCrore(pt.valueUsd)
            : Number(pt.valueUsd) || 0;
      totalsByYear.set(key, totalsByYear.get(key) + addVal);
    });
  });

  if (!usedHistory) {
    const rawVals = exportDataCache?.graph?.yearly?.values || [];
    return {
      labels: years,
      values: rawVals.map((v) => (currentUnit === "inr" ? usdToInrCrore(v) : Number(v) || 0))
    };
  }

  return {
    labels: years,
    values: years.map((yr) => Number((totalsByYear.get(String(yr)) || 0).toFixed(2)))
  };
}

function buildCategoryChartSeries() {
  const yearRows = buildYearDataset(currentYear);
  const totals = new Map();

  yearRows.forEach((row) => {
    const slug = row.category || "other";
    const val =
      currentUnit === "mt"
        ? row.quantityMt
        : currentUnit === "inr"
          ? row.valueInrCr
          : row.valueUsd;
    totals.set(slug, (totals.get(slug) || 0) + val);
  });

  const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  return {
    slugs: sorted.map(([slug]) => slug),
    labels: sorted.map(([slug]) => formatCategoryLabel(slug)),
    values: sorted.map(([, val]) => Number(val.toFixed(2)))
  };
}

function setPointerOnChartHover(event, elements) {
  const target = event?.native?.target;
  if (target) {
    target.style.cursor = elements.length ? "pointer" : "default";
  }
}

function createCharts() {
  if (typeof Chart === "undefined") {
    renderChartFallback(exportChartCanvas, "Charts are unavailable because Chart.js could not be loaded.");
    renderChartFallback(categoryPieCanvas, "Reconnect to the internet or bundle Chart.js locally.");
    renderChartFallback(countryBarCanvas, "The explorer table and cards still work offline.");
    return;
  }

  const unitLabel =
    currentUnit === "inr" ? "INR Crore" : currentUnit === "mt" ? "Volume (MT)" : "USD";
  const catScopeSuffix =
    currentCategory !== "all" ? ` — ${formatCategoryLabel(currentCategory)}` : "";

  if (exportChartTitleEl) {
    exportChartTitleEl.textContent = `Yearly Export Comparison (${unitLabel})${catScopeSuffix}`;
  }
  if (categoryChartTitleEl) {
    categoryChartTitleEl.textContent = `Category Contribution — ${currentYear || getLatestYearLabel()} (${unitLabel})`;
  }

  // 1. Yearly Line Chart
  const yearlySeries = buildYearlyChartSeries();
  clearChartFallback(exportChartCanvas);
  const exportChartCtx = exportChartCanvas?.getContext("2d");
  if (exportChartCtx) {
    exportChart?.destroy();
    exportChart = new Chart(exportChartCtx, {
      type: "line",
      data: {
        labels: yearlySeries.labels,
        datasets: [{
          label: `Total Exports (${unitLabel})`,
          data: yearlySeries.values,
          borderColor: "#0a6c3e",
          backgroundColor: "rgba(10, 108, 62, 0.14)",
          fill: true,
          tension: 0.25,
          pointRadius: yearlySeries.labels.map((yr) => (String(yr) === String(currentYear) ? 7 : 4)),
          pointBackgroundColor: yearlySeries.labels.map((yr) =>
            String(yr) === String(currentYear) ? "#f59e0b" : "#0a6c3e"
          )
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onHover: setPointerOnChartHover,
        onClick: (_evt, elements) => {
          if (!elements.length) return;
          const clickedYear = String(yearlySeries.labels[elements[0].index]);
          if (clickedYear && clickedYear !== currentYear) {
            currentYear = clickedYear;
            if (yearFilter) yearFilter.value = clickedYear;
            renderStats(false);
            renderActiveView();
            renderOdopMap();
            renderComparisonStudio();
            createCharts();
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Total: ${formatAxisByUnit(Number(ctx.parsed.y))} (click to switch FY)`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: false,
            ticks: { callback: (value) => formatAxisByUnit(Number(value)) }
          }
        },
        interaction: { mode: "index", intersect: false }
      }
    });
  }

  // 2. Category Pie Chart
  const catSeries = buildCategoryChartSeries();
  const catTotal = catSeries.values.reduce((sum, val) => sum + val, 0);
  clearChartFallback(categoryPieCanvas);
  const categoryPieCtx = categoryPieCanvas?.getContext("2d");
  if (categoryPieCtx) {
    categoryPieChart?.destroy();
    categoryPieChart = new Chart(categoryPieCtx, {
      type: "pie",
      data: {
        labels: catSeries.labels,
        datasets: [{
          data: catSeries.values,
          backgroundColor: catSeries.slugs.map((slug, i) => {
            const base = CHART_PALETTE[i % CHART_PALETTE.length];
            if (currentCategory === "all" || slug === currentCategory) return base;
            return `${base}55`;
          }),
          offset: catSeries.slugs.map((slug) => (slug === currentCategory ? 14 : 0)),
          borderColor: "#ffffff",
          borderWidth: 2,
          hoverOffset: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onHover: setPointerOnChartHover,
        onClick: (_evt, elements) => {
          if (!elements.length) return;
          const clickedSlug = catSeries.slugs[elements[0].index];
          currentCategory = currentCategory === clickedSlug ? "all" : clickedSlug;
          if (categoryFilter) categoryFilter.value = currentCategory;
          renderActiveView();
          createCharts();
        },
        plugins: {
          legend: { position: "bottom", labels: { padding: 14 } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = Number(ctx.raw) || 0;
                const pct = catTotal > 0 ? ((raw / catTotal) * 100).toFixed(1) : "0.0";
                return ` ${ctx.label}: ${pct}% (${formatAxisByUnit(raw)}) — click to filter`;
              }
            }
          }
        }
      }
    });
  }

  // 3. Country Bar Chart
  const meta = exportDataCache?.meta || {};
  const countriesList = exportDataCache?.countries || [];
  const countryLabels = countriesList.length
    ? countriesList.map((c) => c.country)
    : exportDataCache?.graph?.countries?.labels || [];
  const rawCountryUsd = countriesList.length
    ? countriesList.map((c) => Number(c.value) || 0)
    : (exportDataCache?.graph?.countries?.values || []).map((v) => Number(v) || 0);

  const countryUnit = currentUnit === "inr" ? "inr" : "usd";
  if (countryChartTitleEl) {
    countryChartTitleEl.textContent =
      currentUnit === "mt"
        ? "Top Importing Countries (USD — country tonnage N/A)"
        : currentUnit === "inr"
          ? "Top Importing Countries (INR Crore)"
          : "Top Importing Countries (USD)";
  }

  countryBarChart?.destroy();
  countryBarChart = null;

  if (meta.countryDataAvailable === false || !countryLabels.length) {
    renderChartFallback(
      countryBarCanvas,
      "Country-wise export breakdown is temporarily unavailable from APEDA."
    );
  } else {
    clearChartFallback(countryBarCanvas);
    const countryBarCtx = countryBarCanvas?.getContext("2d");
    const countryVals = rawCountryUsd.map((v) =>
      countryUnit === "inr" ? Number(usdToInrCrore(v).toFixed(2)) : v
    );
    if (countryBarCtx) {
      countryBarChart = new Chart(countryBarCtx, {
        type: "bar",
        data: {
          labels: countryLabels,
          datasets: [{
            label: countryUnit === "inr" ? "Export Value (INR Cr)" : "Export Value (USD)",
            data: countryVals,
            backgroundColor: countryLabels.map((name) =>
              currentQuery && name.toLowerCase() === currentQuery.toLowerCase()
                ? "#f59e0b"
                : "#0a6c3e"
            ),
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onHover: setPointerOnChartHover,
          onClick: (_evt, elements) => {
            if (!elements.length) return;
            const countryName = countryLabels[elements[0].index];
            const nextQuery =
              currentQuery.toLowerCase() === countryName.toLowerCase() ? "" : countryName;
            currentQuery = nextQuery;
            if (searchInput) searchInput.value = nextQuery;
            renderActiveView();
            createCharts();
            if (nextQuery) {
              document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const share = countriesList[ctx.dataIndex]?.sharePct;
                  const shareText = typeof share === "number" ? ` (${share}% share)` : "";
                  return ` ${formatAxisByUnit(Number(ctx.parsed.y), countryUnit)}${shareText} — click to filter`;
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: (value) => formatAxisByUnit(Number(value), countryUnit)
              }
            }
          }
        }
      });
    }
  }
}

/* ---------------- CSV Export ---------------- */

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function exportFilteredCsv() {
  if (!lastFilteredRows.length) return;

  const headers = [
    "Commodity",
    "HS-4 Code",
    "Category",
    "Financial Year",
    "Export Value (USD)",
    "Export Value (INR Crore)",
    "Volume (MT)",
    "Unit Value (USD/MT)",
    "YoY Growth (%)",
    "Share of Total (%)",
    "Top Importing Country",
    "Top Producing States",
    "GI Tags"
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];
  lastFilteredRows.forEach((row) => {
    const csvRow = [
      row.name,
      row.hs4 || "",
      formatCategoryLabel(row.category),
      row.activeYear,
      row.valueUsd.toFixed(2),
      row.valueInrCr.toFixed(2),
      row.quantityMt.toFixed(2),
      row.quantityMt > 0 ? (row.valueUsd / row.quantityMt).toFixed(2) : "",
      typeof row.yoyGrowthPct === "number" ? row.yoyGrowthPct.toFixed(2) : "",
      row.sharePct.toFixed(2),
      row.topDestinationObj ? row.topDestinationObj.country : "",
      row.topStates.join("; "),
      row.giTags.join("; ")
    ];
    lines.push(csvRow.map(escapeCsvCell).join(","));
  });

  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeYear = (currentYear || "latest").replace(/[^a-zA-Z0-9_-]/g, "");
  const safeCat = currentCategory.replace(/[^a-zA-Z0-9_-]/g, "");
  link.href = url;
  link.download = `agriexport_${safeYear}_${safeCat}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* ---------------- Filters & Events ---------------- */

function syncFilters() {
  const meta = exportDataCache?.meta || {};
  const products = exportDataCache?.products || [];

  const fySet = new Set(meta.financialYears || []);
  if (!fySet.size) {
    products.forEach((p) => {
      if (Array.isArray(p.history) && p.history.length) {
        p.history.forEach((pt) => fySet.add(String(pt.year)));
      } else if (p.financialYear || p.year) {
        fySet.add(String(p.financialYear || p.year));
      }
    });
  }
  const years = Array.from(fySet).sort((a, b) => b.localeCompare(a));
  defaultYear = years[0] || getLatestYearLabel();

  if (yearFilter) {
    clearChildren(yearFilter);
    years.forEach((yr) => {
      const option = document.createElement("option");
      option.value = yr;
      option.textContent = yr;
      yearFilter.appendChild(option);
    });
    yearFilter.value = defaultYear;
  }
  currentYear = defaultYear;

  if (categoryFilter) {
    const categoryCounts = new Map();
    products.forEach((product) => {
      const cat = product.category || "other";
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
    });

    const sortedCategories = Array.from(categoryCounts.keys()).sort((a, b) => {
      if (a === "other") return 1;
      if (b === "other") return -1;
      return a.localeCompare(b);
    });

    clearChildren(categoryFilter);
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = `All Categories (${products.length})`;
    categoryFilter.appendChild(allOpt);

    sortedCategories.forEach((cat) => {
      const option = document.createElement("option");
      option.value = cat;
      option.textContent = `${formatCategoryLabel(cat)} (${categoryCounts.get(cat)})`;
      categoryFilter.appendChild(option);
    });

    categoryFilter.value = "all";
    currentCategory = "all";
  }
}

function syncSortSelect() {
  if (!sortFilter) return;
  const combo = `${currentSortCol}-${currentSortDir}`;
  const hasOpt = Array.from(sortFilter.options).some((opt) => opt.value === combo);
  if (hasOpt) sortFilter.value = combo;
}

function setUnit(unit) {
  if (!["usd", "inr", "mt"].includes(unit) || unit === currentUnit) return;
  currentUnit = unit;

  unitToggleEl?.querySelectorAll(".seg-btn").forEach((btn) => {
    const active = btn.dataset.unit === unit;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  renderStats(false);
  renderActiveView();
  renderComparisonStudio();
  renderOdopMap();
  createCharts();
}

function setView(view) {
  if (!["cards", "table"].includes(view) || view === currentView) return;
  currentView = view;

  viewToggleEl?.querySelectorAll(".seg-btn").forEach((btn) => {
    const active = btn.dataset.view === view;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  renderActiveView();
}

function resetFilters() {
  currentQuery = "";
  currentCategory = "all";
  currentSortCol = "value";
  currentSortDir = "desc";
  currentYear = defaultYear;

  if (searchInput) searchInput.value = "";
  if (categoryFilter) categoryFilter.value = "all";
  if (sortFilter) sortFilter.value = "value-desc";
  if (yearFilter) yearFilter.value = defaultYear;

  renderStats(false);
  renderActiveView();
  renderComparisonStudio();
  renderOdopMap();
  createCharts();
}

const debouncedSearch = debounce((query) => {
  currentQuery = query.trim();
  renderActiveView();
  renderOdopMap();
}, 200);

function buildInquirySummary() {
  const type = inquiryTypeEl?.value || "Data Request";
  const name = contactForm?.querySelector("#name")?.value.trim() || "";
  const email = contactForm?.querySelector("#email")?.value.trim() || "";
  const message = contactForm?.querySelector("#message")?.value.trim() || "";
  return {
    type,
    name,
    email,
    message,
    contextUrl: window.location.href,
    text: `[AgriExport] ${type}\nFrom: ${name} <${email}>\nActive View: ${window.location.href}\n\n${message}`
  };
}

function setupEventListeners() {
  searchInput?.addEventListener("input", (event) => debouncedSearch(event.target.value));
  searchBtn?.addEventListener("click", () => {
    currentQuery = searchInput?.value.trim() || "";
    renderActiveView();
    renderOdopMap();
  });

  categoryFilter?.addEventListener("change", (event) => {
    currentCategory = event.target.value;
    renderActiveView();
    createCharts();
  });

  sortFilter?.addEventListener("change", (event) => {
    const [col, dir] = event.target.value.split("-");
    currentSortCol = col || "value";
    currentSortDir = dir || "desc";
    renderActiveView();
  });

  yearFilter?.addEventListener("change", (event) => {
    currentYear = event.target.value;
    renderStats(false);
    renderActiveView();
    renderComparisonStudio();
    renderOdopMap();
    createCharts();
  });

  applyFiltersBtn?.addEventListener("click", () => {
    resetFilters();
    applyFiltersBtn.textContent = "Filters Reset";
    setTimeout(() => {
      applyFiltersBtn.textContent = "Reset Filters";
    }, 900);
  });

  unitToggleEl?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-unit]");
    if (btn) setUnit(btn.dataset.unit);
  });

  viewToggleEl?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-view]");
    if (btn) setView(btn.dataset.view);
  });

  shareViewBtn?.addEventListener("click", async () => {
    syncUrlState();
    const original = shareViewBtn.textContent;
    try {
      await navigator.clipboard.writeText(window.location.href);
      shareViewBtn.textContent = "Link Copied!";
    } catch {
      shareViewBtn.textContent = "URL Updated";
    }
    setTimeout(() => {
      shareViewBtn.textContent = original;
    }, 1200);
  });

  exportCsvBtn?.addEventListener("click", () => {
    exportFilteredCsv();
    const original = exportCsvBtn.textContent;
    exportCsvBtn.textContent = "CSV Downloaded";
    setTimeout(() => {
      exportCsvBtn.textContent = original;
    }, 1100);
  });

  productTableHead?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-sort-col]");
    if (!btn) return;
    const col = btn.dataset.sortCol;
    if (currentSortCol === col) {
      currentSortDir = currentSortDir === "desc" ? "asc" : "desc";
    } else {
      currentSortCol = col;
      currentSortDir = col === "name" || col === "hs" ? "asc" : "desc";
    }
    syncSortSelect();
    renderActiveView();
  });

  // Comparison Studio & Tray buttons
  compareClearBtn?.addEventListener("click", clearComparison);
  compareTrayClearBtn?.addEventListener("click", clearComparison);
  compareJumpBtn?.addEventListener("click", () => {
    compareSectionEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ODOP Map actions
  mapFilterStateBtn?.addEventListener("click", () => {
    if (selectedMapState) applySearchFilterFromCrossAction(selectedMapState);
  });
  mapClearStateBtn?.addEventListener("click", () => {
    currentQuery = "";
    if (searchInput) searchInput.value = "";
    renderActiveView();
    renderOdopMap();
    createCharts();
  });

  // Drawer interactions
  drawerCloseBtn?.addEventListener("click", closeIntelligenceDrawer);
  drawerBackdrop?.addEventListener("click", closeIntelligenceDrawer);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !intelDrawer.hidden) {
      closeIntelligenceDrawer();
    }
  });

  drawerCopyHsBtn?.addEventListener("click", async () => {
    if (!activeDrawerHsCode) return;
    try {
      await navigator.clipboard.writeText(activeDrawerHsCode);
      drawerCopyHsBtn.textContent = "Copied!";
    } catch {
      drawerCopyHsBtn.textContent = `HS ${activeDrawerHsCode}`;
    }
    setTimeout(() => {
      drawerCopyHsBtn.textContent = "Copy HS";
    }, 1200);
  });

  // Actionable Contact / Data Request Form
  copyInquiryBtn?.addEventListener("click", async () => {
    const summary = buildInquirySummary();
    if (!summary.name || !summary.email || !summary.message) {
      contactStatus.textContent = "Fill in your name, email, and message first.";
      return;
    }
    try {
      await navigator.clipboard.writeText(summary.text);
      contactStatus.textContent = "Request summary copied to clipboard.";
    } catch {
      contactStatus.textContent = "Could not copy automatically — use Open Email Draft.";
    }
  });

  contactForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const summary = buildInquirySummary();

    if (!summary.name || !summary.email || !summary.message) {
      contactStatus.textContent = "Please fill in all fields.";
      return;
    }

    if (FORM_ENDPOINT) {
      contactStatus.textContent = "Submitting request...";
      try {
        const res = await fetchWithTimeout(FORM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(summary)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        contactStatus.textContent = "Request submitted successfully!";
        contactForm.reset();
        return;
      } catch {
        contactStatus.textContent = "Endpoint unreachable — opening email draft instead.";
      }
    }

    const subject = encodeURIComponent(`[AgriExport] ${summary.type}`);
    const body = encodeURIComponent(summary.text);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    contactStatus.textContent = "Opened your default email client with a pre-filled data request.";
  });
}

async function init() {
  if (footerYearEl) {
    footerYearEl.textContent = String(new Date().getFullYear());
  }

  await loadExportData();
  syncFilters();
  hydrateStateFromUrl();
  setupEventListeners();
  renderStats(true);
  renderActiveView();
  renderComparisonStudio();
  renderOdopMap();
  createCharts();
}

init();