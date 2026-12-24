export const TRADE_TYPES = [
  { slug: "manufacturer", label: "Manufacturers", keywords: ["manufactur"], icon: "🏭" },
  { slug: "wholesaler", label: "Wholesalers", keywords: ["wholesale"], icon: "📦" },
  { slug: "retailer", label: "Retail jewellers", keywords: ["jewellers"], icon: "🏬" },
  { slug: "exporter", label: "Exporters", keywords: ["export"], icon: "🚢" },
  { slug: "bullion", label: "Bullion dealers", keywords: ["bullion"], icon: "🪙" },
  { slug: "diamonds", label: "Diamonds", keywords: ["diam"], icon: "💎" },
  { slug: "gemstones", label: "Gems & stones", keywords: ["gems"], icon: "🔮" },
  { slug: "silver", label: "Silver", keywords: ["silver"], icon: "⚪" },
  { slug: "chains", label: "Chains", keywords: ["chain"], icon: "🔗" },
  { slug: "hallmarking", label: "Hallmarking centres", keywords: ["hallmark", "assay"], icon: "✅" },
  { slug: "refiner", label: "Refiners", keywords: ["refin"], icon: "🔥" },
  { slug: "cad_casting", label: "CAD & casting", keywords: ["casting"], icon: "🖥️" },
  { slug: "tools", label: "Tools & machinery", keywords: ["tools", "machin", "laser"], icon: "🛠️" },
  { slug: "pearls", label: "Pearls", keywords: ["pearl"], icon: "🦪" },
  { slug: "packaging", label: "Packaging & display", keywords: ["packag", "jewellery box", "jewel box"], icon: "🎁" },
  { slug: "imitation", label: "Imitation & fashion", keywords: ["imitation", "artificial", "artifical", "fashion jewel"], icon: "📿" },
  { slug: "antique", label: "Antique, kundan & temple", keywords: ["antique", "kundan", "temple jewel"], icon: "🛕" },
  { slug: "platinum", label: "Platinum", keywords: ["platinum"], icon: "💍" },
  { slug: "labgrown", label: "Lab-grown diamonds", keywords: ["lab grown", "labgrown", "lab-grown", "cvd"], icon: "🔬" },
  { slug: "software", label: "Software & technology", keywords: ["software", "infotech"], icon: "💻" },
  { slug: "training", label: "Training institutes", keywords: ["institute", "academy"], icon: "🎓" },
  { slug: "security", label: "Safes & security", keywords: ["locker", "security", "safe "], icon: "🔐" },
  { slug: "logistics", label: "Logistics & insurance", keywords: ["logistic", "courier", "insurance"], icon: "🚚" },
  { slug: "allied", label: "Allied services", keywords: [], icon: "🤝" },
] as const satisfies readonly { slug: string; label: string; keywords: readonly string[]; icon: string }[];
export const findType = (slug?: string | null) => TRADE_TYPES.find((t) => t.slug === slug);

/** Listings in a category: tagged with it, or with a telling word in the business name. Table alias must be b. */
export function typeCond(t: { slug: string; keywords: readonly string[] }): { sql: string; args: string[] } {
  return { sql: `(EXISTS (SELECT 1 FROM business_types t WHERE t.business_id = b.id AND t.type = ?)${t.keywords.map(() => " OR b.name LIKE ?").join("")})`, args: [t.slug, ...t.keywords.map((k) => `%${k}%`)] };
}

export const CITIES = [
  ["mumbai", "Mumbai", "Zaveri Bazaar, Opera House, Bhuleshwar"],
  ["surat", "Surat", "Mahidharpura, Varachha, Diamond Bourse"],
  ["delhi", "Delhi", "Karol Bagh, Chandni Chowk, Dariba Kalan"],
  ["chennai", "Chennai", "T. Nagar, Sowcarpet, Mint Street"],
  ["kolkata", "Kolkata", "Bowbazar, Burrabazar"],
  ["jaipur", "Jaipur", "Johari Bazaar, MI Road"],
  ["bengaluru", "Bengaluru", "Commercial Street, Avenue Road"],
  ["hyderabad", "Hyderabad", "Basheer Bagh, Charminar, Pathargatti"],
  ["ahmedabad", "Ahmedabad", "Manek Chowk, CG Road"],
  ["rajkot", "Rajkot", "Soni Bazaar, Palace Road"],
  ["thrissur", "Thrissur", "Gold capital of Kerala"],
  ["kochi", "Kochi", "Broadway, MG Road"],
  ["coimbatore", "Coimbatore", "Big Bazaar Street, Raja Street"],
  ["madurai", "Madurai", "South Masi Street"],
  ["pune", "Pune", "Laxmi Road, Ravivar Peth"],
  ["nagpur", "Nagpur", "Itwari, Sarafa Bazaar"],
  ["indore", "Indore", "Sarafa Bazaar, Rajwada"],
  ["lucknow", "Lucknow", "Chowk, Aminabad"],
  ["kanpur", "Kanpur", "Naya Ganj, Sarafa"],
  ["amritsar", "Amritsar", "Guru Bazaar"],
  ["ludhiana", "Ludhiana", "Chaura Bazaar"],
  ["kolhapur", "Kolhapur", "Gujri"],
  ["vijayawada", "Vijayawada", "One Town, Besant Road"],
  ["patna", "Patna", "Bakarganj"],
].map(([slug, label, note]) => ({ slug, label, note }));
export const findCity = (slug?: string | null) => CITIES.find((c) => c.slug === slug);

export const THEMES: Record<string, { label: string; bg: string; accent: string; text: string }> = {
  gold: { label: "Gold", bg: "#0f1020", accent: "#e9c46a", text: "#f5f1e6" },
  emerald: { label: "Emerald", bg: "#06201a", accent: "#34d399", text: "#eafff7" },
  rose: { label: "Rose gold", bg: "#1f1015", accent: "#f4a6a0", text: "#fff1ef" },
  ivory: { label: "Ivory", bg: "#f7f2e7", accent: "#9a7422", text: "#1d1a14" },
  midnight: { label: "Midnight", bg: "#0a1022", accent: "#93c5fd", text: "#eef4ff" },
};

export function waNumber(raw?: string | null): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  return d.length >= 11 && d.length <= 13 ? d : null;
}
export function safeUrl(raw?: string | null): string | null {
  const u = (raw ?? "").trim();
  if (!u) return null;
  try {
    const p = new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`);
    return p.protocol === "http:" || p.protocol === "https:" ? p.toString() : null;
  } catch { return null; }
}
export const initials = (name: string) =>
  name.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w[0] ?? "")).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "J";

// States and union territories with their GSTIN prefix.
export const STATES = [
  ["27", "Maharashtra"], ["24", "Gujarat"], ["07", "Delhi"], ["29", "Karnataka"], ["19", "West Bengal"], ["32", "Kerala"], ["08", "Rajasthan"],
  ["37", "Andhra Pradesh"], ["33", "Tamil Nadu"], ["36", "Telangana"], ["03", "Punjab"], ["10", "Bihar"], ["09", "Uttar Pradesh"], ["06", "Haryana"],
  ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["18", "Assam"], ["05", "Uttarakhand"], ["30", "Goa"], ["02", "Himachal Pradesh"], ["20", "Jharkhand"],
  ["21", "Odisha"], ["01", "Jammu and Kashmir"], ["04", "Chandigarh"], ["34", "Puducherry"], ["16", "Tripura"], ["17", "Meghalaya"], ["14", "Manipur"],
  ["13", "Nagaland"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"], ["15", "Mizoram"], ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["38", "Ladakh"], ["35", "Andaman and Nicobar Islands"],
].map(([code, label]) => ({ code, label, slug: label.toLowerCase().replace(/[^a-z]+/g, "-") }));
export const findState = (slug?: string | null) => STATES.find((s) => s.slug === slug);
export const stateFromGst = (gst?: string | null) => STATES.find((s) => s.code === (gst ?? "").slice(0, 2))?.label ?? null;

/** Trade-directory names arrive in capitals with stray spaces ("A.L. DIAMONDS  MANUFACTURING"). Tidy them for titles and headings. */
const KEEP_UPPER = new Set(["LLP", "HUF", "UK", "USA", "UAE", "II", "III", "IV", "CAD", "BIS", "GST", "OPC"]);
const SMALL = new Set(["and", "of", "the", "for", "&"]);
export function tidyName(raw: string): string {
  const s = raw.replace(/\s+/g, " ").replace(/\s+([,.)])/g, "$1").replace(/,+$/, "").trim();
  const letters = s.replace(/[^A-Za-z]/g, "");
  const upper = letters.replace(/[^A-Z]/g, "").length;
  if (!letters || upper / letters.length < 0.8) return s; // already mixed case: leave as written
  return s.split(" ").map((w, i) => {
    const bare = w.replace(/[^A-Za-z]/g, "");
    if (KEEP_UPPER.has(bare)) return w;
    if (/^([A-Za-z]\.){1,4}[A-Za-z]?\.?$/.test(w)) return w.toUpperCase(); // initials like A.L. or S.K.
    const lw = w.toLowerCase();
    if (i > 0 && SMALL.has(lw)) return lw;
    return lw.replace(/(^|[(\-/&'])([a-z])/g, (_m, p, ch) => p + ch.toUpperCase());
  }).join(" ");
}
export const tidyCity = (s?: string | null) => (s ? s.replace(/\s+/g, " ").replace(/[,\s]+$/, "").trim() : "");

/** A short locality from a free-text address ("..., Bada Bazar, Indore ...") or "" when none is usable. */
export function locality(address: string | null | undefined, city: string): string {
  if (!address) return "";
  const parts = address.split(/[,\n]/).map((p) => p.replace(/[-:]?\s*(pin\s*:?)?\s*\d{6}\b.*/i, "").trim()).filter(Boolean);
  const cityL = city.toLowerCase();
  const usable = parts.filter((p) => p.length >= 4 && p.length <= 28 && !/\d/.test(p) && p.toLowerCase() !== cityL && !/^(india|maharashtra|gujarat|karnataka|tamil nadu|kerala|rajasthan|madhya ?pradesh|chhattisgarh|telangana|andhra pradesh|west bengal|uttar pradesh|delhi|punjab|haryana|odisha|bihar|goa)$/i.test(p) && !/\b(floor|shop|building|bldg|no\.?|plot|room|flat|office)\b/i.test(p));
  return usable.length ? tidyName(usable[usable.length - 1]) : "";
}
