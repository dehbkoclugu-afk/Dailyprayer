// structuralStatus reflects the exact upstream file after the 66-book/chapter gate.
// It is deliberately separate from rights review: text completeness is not a license grant.
export const OPEN_BIBLES_PACK_SOURCES = {
  sq: { file: 'sqi-albanian.osis.xml', format: 'osis', edition: 'Albanian Bible', rights: 'candidate-needs-review', structuralStatus: 'pass' },
  bg: { file: 'bul-bulgarian.osis.xml', format: 'osis', edition: 'Rejected Bulgarian source', rights: 'rejected-source-mismatch', structuralStatus: 'pass', blocker: 'text matches copyrighted Veren contemporary edition' },
  da: { file: 'dan-danish.osis.xml', format: 'osis', edition: 'Danish Bible', rights: 'candidate-needs-review', structuralStatus: 'blocked', blocker: 'missing Psalm 100; use CrossWire PD fallback' },
  fi: { file: 'fin-biblia.osis.xml', format: 'osis', edition: 'Finnish Bible', rights: 'candidate-needs-review', structuralStatus: 'pass' },
  hu: { file: 'hun-karoli.osis.xml', format: 'osis', edition: 'Hungarian Károli Bible', rights: 'candidate-needs-review', structuralStatus: 'pass' },
  lv: { file: 'lav-latvian.osis.xml', format: 'osis', edition: 'Latvian Bible', rights: 'candidate-needs-review', structuralStatus: 'blocked', blocker: 'New Testament only; use CrossWire PD fallback' },
  mi: { file: 'mri-maori.osis.xml', format: 'osis', edition: 'Māori Bible', rights: 'candidate-needs-review', structuralStatus: 'pass' },
  no: { file: 'nor-norwegian.osis.xml', format: 'osis', edition: 'Norwegian Bible', rights: 'candidate-needs-review', structuralStatus: 'blocked', blocker: 'missing canonical books; use CrossWire PD fallback' },
  pl: { file: 'pol-gdanska.osis.xml', format: 'osis', edition: 'Biblia Gdańska', rights: 'candidate-needs-review', structuralStatus: 'blocked', blocker: 'corrupt/misordered Chronicles; use CrossWire PD fallback' },
  sv: { file: 'swe-swedish.osis.xml', format: 'osis', edition: 'Swedish Bible', rights: 'candidate-needs-review', structuralStatus: 'blocked', blocker: 'missing 1 Peter 4; use CrossWire PD fallback' },
  tl: { file: 'tgl-tagalog.osis.xml', format: 'osis', edition: 'Ang Dating Biblia', rights: 'candidate-needs-review', structuralStatus: 'pass' },
  th: { file: 'tha-thai.osis.xml', format: 'osis', edition: 'Rejected Thai source', rights: 'rejected-source-mismatch', structuralStatus: 'pass', blocker: 'text matches copyrighted Thai KJV edition' },
  tr: { file: 'tur-turkish.osis.xml', format: 'osis', edition: 'Rejected Turkish source', rights: 'rejected-source-mismatch', structuralStatus: 'blocked', blocker: 'text matches copyrighted modern Kutsal Kitap Yeni Çeviri and also lacks Obadiah' },
  ru: { file: 'rus-synodal.zefania.xml', format: 'zefania', edition: 'Russian Synodal Translation', rights: 'verified-us-public-domain', structuralStatus: 'pass' },
};

// Pinned to the immutable upstream commit immediately before seven1m/open-bibles
// deleted mri-maori.osis.xml (Māori licensing still requires independent review).
export const OPEN_BIBLES_REF = '22c8bcaf2e02d02c38dcf2b748243f74ea9234cf';

export const openBiblesRawUrl = (file) =>
  `https://raw.githubusercontent.com/seven1m/open-bibles/${OPEN_BIBLES_REF}/${file}`;
export const openBiblesBlobUrl = (file) =>
  `https://github.com/seven1m/open-bibles/blob/${OPEN_BIBLES_REF}/${file}`;
