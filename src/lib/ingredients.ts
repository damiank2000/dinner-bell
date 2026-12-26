/** Reads a recipe's ingredient list, and works out what needs doing to them before cooking. */

export interface PrepJob {
  name: string;
  minutes: number;
}

/** What an ingredient list calls a job, and the instruction it becomes. */
const JOBS: Record<string, string> = {
  rinsed: 'rinse',
  washed: 'wash',
  scrubbed: 'scrub',
  drained: 'drain',
  peeled: 'peel',
  trimmed: 'trim',
  cored: 'core',
  deseeded: 'deseed',
  seeded: 'deseed',
  pitted: 'stone',
  stoned: 'stone',
  shelled: 'shell',
  halved: 'halve',
  quartered: 'quarter',
  chopped: 'chop',
  sliced: 'slice',
  diced: 'dice',
  cubed: 'cube',
  shredded: 'shred',
  julienned: 'julienne',
  grated: 'grate',
  zested: 'zest',
  juiced: 'juice',
  crushed: 'crush',
  minced: 'mince',
  ground: 'grind',
  mashed: 'mash',
  torn: 'tear',
  crumbled: 'crumble',
  blended: 'blend',
  beaten: 'beat',
  whisked: 'whisk',
  separated: 'separate',
  melted: 'melt',
  softened: 'soften',
  soaked: 'soak',
};
/** Jobs that take longer than a moment. */
const FIDDLY = /^(peel|core|deseed|stone|shell|chop|slice|dice|cube|shred|julienne|grate)$/;

const AMOUNT = /^(?:\d|[½¼¾⅓⅔]|a |an |half (a|an) |(juice|zest)\b|salt\b|freshly\b|(a )?(pinch|handful|splash|knob|bunch)\b)/i;
const UNIT =
  '(?:g|kg|ml|cl|l|litres?|cm|mm|tsp|tbsp|teaspoons?|tablespoons?|cups?|oz|lbs?|tins?|cans?|jars?|packs?|packets?|handfuls?|pinch(?:es)?|bunch(?:es)?|sprigs?|knobs?|pieces?|x)';
const LEADING = [
  /^(?:[\d½¼¾⅓⅔./–-]+)\s*/,
  new RegExp(`^${UNIT}\\b\\s*`, 'i'),
  /^(?:cloves?|sticks?|slices?|heads?) of\s+/i,
  /^(?:of|a|an|half)\b\s*/i,
  /^(?:small|medium|large|big|fresh|ripe|root|whole|peeled|finely|roughly|thinly|freshly|chopped|sliced|diced|grated|crushed|minced|-sized)\b\s*/i,
];

const isHeading = (line: string) => /^(for the\b.*|.*:)$/i.test(line);

/**
 * The ingredient lines of a recipe: those under an "Ingredients" heading or, failing that,
 * the lines before the method that start with an amount.
 */
export function ingredientLines(lines: string[]): string[] {
  const heading = lines.findIndex((l) => /^(ingredients|you('ll| will) need|what you need)\b.{0,30}$/i.test(l));
  const found: string[] = [];
  for (const line of lines.slice(heading + 1)) {
    if (!line) continue;
    // The method has begun: a heading, a numbered step or a proper sentence.
    if (/^(method|directions|instructions|preparation|steps|how to (make|cook).*)\s*:?$/i.test(line)) break;
    if (/^(step\s*)?\d{1,2}\s*[.)]\s/i.test(line) || (/\.$/.test(line) && line.split(' ').length > 6)) break;
    if (isHeading(line) || /^(serves|makes|prep|cook|total|ready in)\b/i.test(line)) continue;

    const text = line.replace(/^[-•*▢]\s*/, '');
    const previous = found[found.length - 1];
    // A line wrapped by copying from a photo.
    if (previous && /(,|\b(a|an|and|or|to|of))$/i.test(previous) && /^[a-z]/.test(text)) found[found.length - 1] += ` ${text}`;
    else if (heading >= 0 || AMOUNT.test(text)) found.push(text);
  }
  return found;
}

/** The ingredient itself, without amounts or how it's bought. */
function ingredientName(head: string): string {
  let text = head.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  for (let before = ''; before !== text; ) {
    before = text;
    for (const pattern of LEADING) text = text.replace(pattern, '');
  }
  return text
    .replace(/\b(plus|or)\b.*$/i, '')
    .replace(/\s+\b(finely |roughly |thinly )?(chopped|sliced|diced|grated|crushed|minced)$/i, '')
    .trim()
    .toLowerCase();
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The job an ingredient line asks for, if it asks for one. */
export function prepFor(line: string): PrepJob | undefined {
  const plain = line.replace(/\([^)]*\)/g, ' ').trim();
  const juice = plain.match(/^(juice and zest|zest and juice|juice|zest) (?:of|from) (.+)/i);
  if (juice) {
    const verb = juice[1].toLowerCase().replace(/(juice|zest) and (juice|zest)/, 'zest and juice');
    return { name: `${capital(verb)} the ${ingredientName(juice[2].split(',')[0])}`, minutes: 3 };
  }

  const comma = plain.indexOf(',');
  const head = comma < 0 ? plain : plain.slice(0, comma);
  const tail = comma < 0 ? '' : plain.slice(comma + 1);
  // Before the comma, words like these usually say how it's bought: "tin of chopped tomatoes".
  const bought = /\b(tins?|cans?|jars?|packs?|packets?)\b/i.test(head);
  const inHead = bought ? [] : (head.match(/\b(chopped|sliced|diced|grated)\b|\b(crushed|minced|beaten|melted|softened)$/gi) ?? []);
  const words = [...inHead, ...(tail.match(/[a-z]+/gi) ?? [])].map((w) => w.toLowerCase()).filter((w) => w in JOBS);
  if (!words.length) return undefined;

  const verbs = [...new Set(words.map((w) => JOBS[w]))];
  const joiner = /\bor\b/i.test(tail) && verbs.length === 2 ? ' or ' : ' and ';
  const doing = verbs.length > 2 ? `${verbs.slice(0, -1).join(', ')} and ${verbs[verbs.length - 1]}` : verbs.join(joiner);
  const name = ingredientName(head);
  if (!name) return undefined;
  return { name: `${capital(doing)} the ${name}`, minutes: verbs.some((v) => FIDDLY.test(v)) ? 3 : 2 };
}

const MEASURE_MINUTES = 5;

/** The mise en place: a job for each ingredient that needs one, then weighing out the rest. */
export function prepJobs(ingredients: string[]): PrepJob[] {
  const jobs = ingredients.map(prepFor);
  const asked = jobs.filter((j): j is PrepJob => !!j);
  const rest = asked.length ? 'the other ingredients' : 'the ingredients';
  return [...asked, ...(jobs.length - asked.length >= 3 ? [{ name: `Measure out ${rest}`, minutes: MEASURE_MINUTES }] : [])];
}
