/** Couvertures prédéfinies (dégradés et couleurs façon Notion). Valeur stockée : "gradient:<n>" ou une URL. */
export const COVERS: Record<string, string> = {
  "gradient:1": "linear-gradient(120deg, #f6d365 0%, #fda085 100%)",
  "gradient:2": "linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%)",
  "gradient:3": "linear-gradient(120deg, #d4fc79 0%, #96e6a1 100%)",
  "gradient:4": "linear-gradient(120deg, #fbc2eb 0%, #a6c1ee 100%)",
  "gradient:5": "linear-gradient(120deg, #84fab0 0%, #8fd3f4 100%)",
  "gradient:6": "linear-gradient(120deg, #e0c3fc 0%, #8ec5fc 100%)",
  "gradient:7": "linear-gradient(120deg, #ff9a9e 0%, #fecfef 100%)",
  "gradient:8": "linear-gradient(120deg, #434343 0%, #000000 100%)",
  "color:red": "#e16259",
  "color:yellow": "#dfab01",
  "color:blue": "#337ea9",
  "color:green": "#4dab9a",
  "color:beige": "#e5d3b3",
  "color:purple": "#9a6dd7",
};

export function coverStyle(cover: string): React.CSSProperties {
  const preset = COVERS[cover];
  if (preset) return { background: preset };
  return {
    backgroundImage: `url(${JSON.stringify(cover)})`,
    backgroundSize: "cover",
    backgroundPosition: "center 40%",
  };
}

export function randomCover() {
  const keys = Object.keys(COVERS).filter((k) => k.startsWith("gradient"));
  return keys[Math.floor(Math.random() * keys.length)];
}
