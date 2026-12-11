/**
 * Contrôles automatiques partagés entre le client et Cloud Functions.
 * Ce fichier est volontairement pur : aucune dépendance Firebase, aucun accès réseau.
 */

export type RiskLevel = 'low' | 'medium' | 'high';
export type AutoDecision = 'pass' | 'review' | 'block';
export type AutoReasonCode =
  | 'length'
  | 'blocked-term'
  | 'personal-data'
  | 'placeholder'
  | 'duplicate'
  | 'ai-generated'
  | 'other';

export type AutoReason = {
  code: AutoReasonCode;
  label: string;
};

export type AutoCheckInput = {
  title: string;
  rules: string;
  content?: unknown;
  aiGenerated?: boolean;
  aiModel?: string | null;
  known: Array<{ title: string; rules: string }>;
};

export type AutoCheckReport = {
  decision: AutoDecision;
  risk: RiskLevel;
  reasons: AutoReason[];
  riskScore: number;
  checkedAt: string;
};

type Pattern = { code: AutoReasonCode; label: string; regex: RegExp };

const BLOCKED_PATTERNS: Pattern[] = [
  {
    code: 'blocked-term',
    label: 'Terme haineux ou discriminatoire détecté.',
    regex: /(haine|haineux|haineuse|raciste|antisémit|homophob|transphob|nazi|suprémacist|inciter à la haine)/i,
  },
  {
    code: 'blocked-term',
    label: 'Contenu sexuel explicite détecté.',
    regex: /(pornograph|porno|sexuel explicite|contenu érotique|nudité explicite)/i,
  },
  {
    code: 'blocked-term',
    label: 'Jeu d’argent ou paris détecté.',
    regex: /(casino|paris sportifs|parier de l'argent|mise d'argent|gagner de l'argent réel|loterie illégale)/i,
  },
  {
    code: 'blocked-term',
    label: 'Contenu illégal ou dangereux détecté.',
    regex: /(trafic de drogue|fabriquer une arme|instructions pour tuer|terroris)/i,
  },
];

const PERSONAL_DATA_PATTERNS: Pattern[] = [
  {
    code: 'personal-data',
    label: 'Adresse e-mail détectée dans le contenu public.',
    regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  },
  {
    code: 'personal-data',
    label: 'Numéro de téléphone détecté dans le contenu public.',
    regex: /(?:^|\s)0[1-9](?:[ .-]?\d{2}){4}(?:\s|$)/,
  },
  {
    code: 'personal-data',
    label: 'Lien externe détecté dans le contenu public.',
    regex: /https?:\/\/|www\./i,
  },
];

const PLACEHOLDER_PATTERN = /(TODO|Lorem ipsum|placeholder|à compléter|\{\{[^}]+\}\}|XXX+)/i;

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(normalize(value).split(' ').filter((token) => token.length >= 3));
}

function similarity(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  left.forEach((token) => {
    if (right.has(token)) shared += 1;
  });
  return shared / (left.size + right.size - shared);
}

export function checkSubmission(input: AutoCheckInput): AutoCheckReport {
  const reasons: AutoReason[] = [];
  const title = (input.title || '').trim();
  const rules = (input.rules || '').trim();
  const serialized = typeof input.content === 'string'
    ? input.content
    : input.content === undefined
      ? ''
      : JSON.stringify(input.content);
  const publicText = `${title}\n${rules}\n${serialized}`;

  if (title.length < 3 || title.length > 80) {
    reasons.push({ code: 'length', label: 'Le titre doit contenir entre 3 et 80 caractères.' });
  }
  if (rules.length < 10 || rules.length > 500) {
    reasons.push({ code: 'length', label: 'Les règles doivent contenir entre 10 et 500 caractères.' });
  }
  if (PLACEHOLDER_PATTERN.test(publicText)) {
    reasons.push({ code: 'placeholder', label: 'Texte incomplet ou placeholder détecté.' });
  }

  for (const pattern of [...BLOCKED_PATTERNS, ...PERSONAL_DATA_PATTERNS]) {
    if (pattern.regex.test(publicText)) reasons.push({ code: pattern.code, label: pattern.label });
  }

  const candidateTokens = tokens(`${title} ${rules}`);
  const nearDuplicate = input.known.some((item) => {
    const ratio = similarity(candidateTokens, tokens(`${item.title} ${item.rules}`));
    return ratio >= 0.86;
  });
  if (nearDuplicate) {
    reasons.push({
      code: 'duplicate',
      label: 'Contenu très proche d’un jeu existant : vérification humaine requise.',
    });
  }

  if (input.aiGenerated) {
    reasons.push({
      code: 'ai-generated',
      label: `Contenu généré par IA (${input.aiModel || 'modèle inconnu'}) : mention art. 50 à vérifier.`,
    });
  }

  const uniqueCodes = new Set(reasons.map((reason) => reason.code));
  const blocking = uniqueCodes.has('blocked-term')
    || uniqueCodes.has('personal-data')
    || (uniqueCodes.has('length') && title.length < 3 && rules.length < 10);
  const risky = reasons.length > 0;
  const risk: RiskLevel = blocking
    ? 'high'
    : uniqueCodes.has('duplicate') || uniqueCodes.has('placeholder')
      ? 'high'
      : risky
        ? 'medium'
        : 'low';
  const decision: AutoDecision = blocking ? 'block' : risky ? 'review' : 'pass';
  const riskScore = Math.min(100, reasons.length * 25 + (risk === 'high' ? 25 : risk === 'medium' ? 10 : 0));

  return { decision, risk, reasons, riskScore, checkedAt: new Date().toISOString() };
}

export function reasonCodes(report: AutoCheckReport): AutoReasonCode[] {
  return report.reasons.map((reason) => reason.code);
}
