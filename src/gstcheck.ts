// GSTIN checks that need no government login or CAPTCHA: structure, the check digit (GSTN's mod-36
// algorithm), the PAN and holder type inside it, and the state code. Used by /tools/gst-number-checker
// and /api/gst, which also look the number up in this directory.
export const GST_STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana",
  "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland",
  "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand",
  "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh", "97": "Other territory", "99": "Centre jurisdiction",
};
const HOLDER: Record<string, string> = {
  P: "an individual or proprietorship", F: "a partnership firm or LLP", C: "a company", H: "a Hindu Undivided Family (HUF)",
  A: "an association of persons", T: "a trust", B: "a body of individuals", L: "a local authority", J: "an artificial juridical person", G: "a government body",
};
const CS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function gstCheckDigit(g14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CS.indexOf(g14[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return CS[(36 - (sum % 36)) % 36];
}

export type GstCheck = { name: string; st: "ok" | "warn" | "fail"; msg: string };

export function checkGstin(raw: string): { gstin: string; valid: boolean; checks: GstCheck[]; pan?: string; state?: string; holder?: string } {
  const g = String(raw || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  const checks: GstCheck[] = [];
  if (g.length !== 15) return { gstin: g, valid: false, checks: [{ name: "Length", st: "fail", msg: `A GST number has 15 characters; this has ${g.length}.` }] };
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(g)) {
    return { gstin: g, valid: false, checks: [{ name: "Format", st: "fail", msg: "Not in the GSTIN pattern: 2-digit state code, 10-character PAN, entity number, Z, check character." }] };
  }
  const state = GST_STATES[g.slice(0, 2)];
  const pan = g.slice(2, 12), holder = HOLDER[pan[3]];
  const cd = gstCheckDigit(g.slice(0, 14));
  checks.push(cd === g[14]
    ? { name: "Check digit", st: "ok", msg: "The last character is correct, so the number is not mistyped." }
    : { name: "Check digit", st: "fail", msg: `The last character should be ${cd}. The number is mistyped or not genuine.` });
  checks.push(state ? { name: "State", st: "ok", msg: `Registered in ${state} (code ${g.slice(0, 2)}).` } : { name: "State", st: "fail", msg: `State code ${g.slice(0, 2)} does not exist.` });
  checks.push({ name: "PAN", st: holder ? "ok" : "warn", msg: `Belongs to PAN ${pan}, which is for ${holder || "an unknown holder type"}.` });
  checks.push({ name: "Registration number", st: "ok", msg: `Registration ${g[12]} for this PAN in this state${g[12] === "1" ? " (the first one)" : ""}.` });
  return { gstin: g, valid: checks.every((c) => c.st !== "fail"), checks, pan, state, holder };
}
