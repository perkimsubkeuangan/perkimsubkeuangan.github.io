const CONFIG = {
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbyp_6X5K5tp7IPiMAlKj3jCZREgIx4SNVRmnk6Sy7N6It0uyZRuLWWjX6UbPpTzEoj6ag/exec",
  TAHUN_ANGGARAN: 2027,
  PAGU_TAHUNAN: 0,
  PAGU_TW: [0, 0, 0, 0]
};

const FORM_UPLOAD = {
  GU: "https://docs.google.com/forms/d/e/1FAIpQLSe3g6pBhcrPy9s28vCqHWD7rZxlJLqs6-bJTuJvZMu_bKcnDw/viewform",
  LS: "https://docs.google.com/forms/d/e/1FAIpQLSdsz2_odkw6p6A-l6DY32vpS39HCPL5HVuzC6kv1RPvj4yK6A/viewform",
  ENTRY_ID: "entry.1525941067"
};

function urlFormUpload(jenis, idSpj) {
  const dasar = FORM_UPLOAD[jenis];
  if (!dasar) return '#';
  return dasar + '?usp=pp_url&' + FORM_UPLOAD.ENTRY_ID + '=' + encodeURIComponent(String(idSpj));
}

window.SERVER_TAHUN = {
  "2027": {
    label: "TA 2027 (Aktif)",
    appsScriptUrl: CONFIG.APPS_SCRIPT_URL,
    forms: {
      GU: "https://docs.google.com/forms/d/e/1FAIpQLSe3g6pBhcrPy9s28vCqHWD7rZxlJLqs6-bJTuJvZMu_bKcnDw/viewform?usp=pp_url&entry.1525941067={ID}",
      LS: "https://docs.google.com/forms/d/e/1FAIpQLSdsz2_odkw6p6A-l6DY32vpS39HCPL5HVuzC6kv1RPvj4yK6A/viewform?usp=pp_url&entry.1525941067={ID}"
    }
  }
};
