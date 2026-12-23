export const GALLERY_BRANDS = [
  { id: "vw", labelBs: "VW", labelEn: "VW", keywords: "volkswagen vw golf passat tiguan arteon polo touareg" },
  { id: "audi", labelBs: "Audi", labelEn: "Audi", keywords: "audi a3 a4 a5 a6 a7 a8 q3 q5 q7 q8 rs sline" },
  { id: "bmw", labelBs: "BMW", labelEn: "BMW", keywords: "bmw m msport f30 g20 e90 f10 g30 x5 x6" },
  { id: "mercedes", labelBs: "Mercedes", labelEn: "Mercedes", keywords: "mercedes benz amg c e s glc gle cla" },
  { id: "skoda", labelBs: "Škoda", labelEn: "Škoda", keywords: "skoda octavia superb kodiaq fabia vrs" },
  { id: "seat", labelBs: "Seat / Cupra", labelEn: "Seat / Cupra", keywords: "seat cupra leon ibiza ateca formentor" },
  { id: "porsche", labelBs: "Porsche", labelEn: "Porsche", keywords: "porsche 911 cayenne macan panamera" },
  { id: "other", labelBs: "Ostalo", labelEn: "Other", keywords: "ostalo other nautika" },
];

export const GALLERY_JOB_TYPES = [
  { id: "presvlacenje", labelBs: "Presvlačenje", labelEn: "Reupholstery", keywords: "presvlacenje koza nappa perforirana reupholstery leather" },
  { id: "preoblikovanje", labelBs: "Preoblikovanje", labelEn: "Reshaping", keywords: "preoblikovanje ravno dno sportski flat bottom reshaping" },
  { id: "carbon", labelBs: "Carbon", labelEn: "Carbon Fiber", keywords: "carbon karbon karbonski" },
  { id: "alcantara", labelBs: "Alcantara", labelEn: "Alcantara", keywords: "alcantara alkantara" },
  { id: "tapaciranje", labelBs: "Tapaciranje interijera", labelEn: "Interior Upholstery", keywords: "tapaciranje interijer sjedista nautika upholstery" },
];

export function getBrandLabel(id, lang = "bs") {
  if (!id) return null;
  const found = GALLERY_BRANDS.find((b) => b.id === id);
  if (!found) return id.toUpperCase();
  return lang === "en" ? found.labelEn : found.labelBs;
}

export function getJobTypeLabel(id, lang = "bs") {
  if (!id) return null;
  const found = GALLERY_JOB_TYPES.find((j) => j.id === id);
  if (!found) return id;
  return lang === "en" ? found.labelEn : found.labelBs;
}

export function normalizeSearchText(value) {
  if (!value) return "";
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}
