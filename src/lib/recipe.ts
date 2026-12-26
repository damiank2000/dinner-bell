import type { Method, Step } from '../types';
import { newId } from './menus';

export interface ReadStep {
  step: Step;
  /** The recipe gave no time, so the minutes are a guess. */
  guessed: boolean;
}

export interface Recipe {
  name: string;
  steps: ReadStep[];
}

const METHOD_HEADING = /^(method|directions|instructions|preparation|steps|how to (make|cook).*)\s*:?$/i;
const INGREDIENTS_HEADING = /^(ingredients|you('ll| will) need|what you need)\b.{0,30}$/i;
const END_HEADING = /^(notes?|tips?|nutrition.*|storage|to store|recipe tips?)\s*:?$/i;
/** Lines about the recipe, not steps of it. */
const ABOUT = /^(serves|makes|yield|difficulty|prep(aration)?( time)?|cook(ing)?( time)?|total( time)?|ready in|easy|course|cuisine)\b\s*[:\-–]?\s*(\d|$|easy|medium)/i;
const INGREDIENT = /^\s*[-•*▢]?\s*(\d+|[½¼¾⅓⅔]|a (pinch|handful|splash|knob|bunch)\b|salt\b|freshly\b)/i;
const NUMBERING = /^\s*(?:(?:step\s*)?\d{1,2}\s*[.):](?!\d)|step\s*\d{1,2}\b|[-•*▢])\s*/i;

const WAIT = /^(?:(?:then|and|cover|loosely|leave|allow|let|set aside|remove[^,.]*?\band\b)[^.]{0,30}?)?\b(rest|stand|cool|chill|marinate|prove|rise|soak|refrigerate|freeze|set aside to)\b/i;
/** In order: the first that matches wins. */
const METHODS: [RegExp, Method][] = [
  [/\bmicrowave/i, 'microwave'],
  [/\bair[- ]?fr(y|yer|ied)/i, 'airfryer'],
  [/\bsteam(er|ing)?\b(?! off)/i, 'steamer'],
  [/\b(deep|stir|shallow)[- ]?fr(y|ied)/i, 'hob'],
  [/\b(roast(ing)?|bake[ds]?|baking(?! (powder|soda|tray|sheet|paper|parchment|dish|tin))|in(to)? the oven|grill)\b/i, 'oven'],
  [/\b(boil(ing)?|simmer|parboil|poach|blanch|fry|frying(?! pan\b)|saut[ée]|sear|brown|melt|sweat|soften|reduce the sauce|hob|(medium|high|low) heat)\b/i, 'hob'],
];
/** Work on the hob that can't be walked away from. */
const STAY = /\b(fry|frying|fried|saut[ée]|sear|brown|soften|sweat|melt|whisk(ing)? constantly|stirring (constantly|continuously|all the time))\b/i;
const PREP = /^(peel|chop|slice|dice|mix|whisk|beat|combine|trim|wash|grate|crush|season|rub|stir together|toss|cut|halve|quarter|score|line|grease|weigh|put .* in(to)? a bowl|make|prepare|roll|knead)\b/i;
/** Jobs that carry on from the cooking before them. */
const FOLLOW_ON = /^(drain|turn|flip|shake|baste|remove|take|return|add|stir|pour|uncover|cover)\b/i;

const WORD_NUMBERS: Record<string, string> = {
  'an hour and a half': '90 minutes',
  'one and a half hours': '90 minutes',
  'half an hour': '30 minutes',
  'quarter of an hour': '15 minutes',
  'an hour': '1 hour',
  'one hour': '1 hour',
  'a few minutes': '3 minutes',
  'a couple of minutes': '2 minutes',
  'a minute': '1 minute',
};
const FRACTIONS: Record<string, string> = { '½': '.5', '¼': '.25', '¾': '.75' };

const DURATION =
  /(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?))?[\s-]*(hours?|hrs?|h|minutes?|mins?|seconds?|secs?)\b(\s*(?:on )?(?:each|per) side)?/gi;

const tidy = (text: string) =>
  Object.entries(WORD_NUMBERS)
    .reduce((t, [words, figure]) => t.replace(new RegExp(`\\b${words}\\b`, 'gi'), figure), text)
    .replace(/(\d)\s*([½¼¾])/g, (_, n: string, f: string) => n + FRACTIONS[f])
    .replace(/[½¼¾]/g, (f) => '0' + FRACTIONS[f]);

/** Total minutes mentioned, taking the longer end of a range. */
export function minutesIn(sentence: string): number | undefined {
  // "Every 10 minutes" says how often, not how long.
  const text = tidy(sentence).replace(/\bevery\s+\d+[^,.;]*/gi, '');
  let total: number | undefined;
  for (const [, low, high, unit, perSide] of text.matchAll(DURATION)) {
    const each = Number(high ?? low) * (/^h/i.test(unit) ? 60 : /^s/i.test(unit) ? 1 / 60 : 1);
    total = (total ?? 0) + each * (perSide ? 2 : 1);
  }
  return total === undefined ? undefined : Math.min(720, Math.max(1, Math.round(total)));
}

/** The oven temperature in °C, preferring the fan figure where both are given. */
export function temperatureIn(sentence: string): number | undefined {
  const fan =
    sentence.match(/(\d{2,3})\s*(?:°|º)?\s*C?\s*fan\b/i) ?? sentence.match(/\bfan(?:\s*oven)?\s*(?:to|at)?\s*(\d{2,3})/i);
  const celsius = fan ?? sentence.match(/(\d{2,3})\s*(?:°|º|degrees\s*)C?(?!\s*F)\b/i) ?? sentence.match(/(\d{3})\s*C\b/i);
  const fahrenheit = sentence.match(/(\d{3})\s*(?:°|º|degrees\s*)?F\b/i);
  const gas = sentence.match(/\bgas(?: mark)?\s*(\d)\b/i);
  const value = celsius
    ? Number(celsius[1])
    : fahrenheit
      ? Math.round(((Number(fahrenheit[1]) - 32) * 5) / 9 / 10) * 10
      : gas
        ? 125 + 15 * Number(gas[1])
        : undefined;
  return value !== undefined && value >= 50 && value <= 260 ? value : undefined;
}

/** The lines of the method, with lines that were only wrapped put back together. */
function methodLines(lines: string[]): string[] {
  const heading = lines.findIndex((l) => METHOD_HEADING.test(l));
  let body = lines.slice(heading + 1);
  const end = body.findIndex((l) => END_HEADING.test(l));
  if (end >= 0) body = body.slice(0, end);

  if (heading < 0) {
    // With no heading to go by, leave out what looks like the title and the ingredients.
    const ingredients = body.findIndex((l) => INGREDIENTS_HEADING.test(l));
    if (ingredients >= 0) body = body.slice(ingredients + 1);
    body = body.filter((l) => {
      const text = l.replace(NUMBERING, '');
      const sentence = /[.!]$/.test(text) || text.split(' ').length > 8;
      return sentence || (!INGREDIENT.test(text) && minutesIn(text) !== undefined);
    });
  }

  const joined: string[] = [];
  let open = false;
  for (const line of body) {
    if (ABOUT.test(line)) continue;
    const numbered = NUMBERING.test(line);
    const text = line.replace(NUMBERING, '').trim();
    if (!text) {
      open = false;
      continue;
    }
    if (open && !numbered && /^[a-z0-9(]/.test(text)) joined[joined.length - 1] += ` ${text}`;
    else joined.push(text);
    open = !/[.!?:]$/.test(text);
  }
  return joined;
}

/** One sentence per job, splitting "… for 20 minutes, then … for an hour" in two. */
const sentences = (line: string): string[] =>
  line
    .split(/(?<=[.!?])\s+(?=[A-Z(])/)
    .flatMap((s) => {
      const parts = s.split(/(?:[,;]\s*(?:and\s+)?|\s+and\s+)then\s+/i);
      return parts.length > 1 && parts.every((p) => minutesIn(p) !== undefined) ? parts : [s];
    })
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

const MAX_NAME = 70;
function shorten(sentence: string): string {
  const text = sentence.replace(/[.!;:,\s]+$/, '');
  const capital = text.charAt(0).toUpperCase() + text.slice(1);
  if (capital.length <= MAX_NAME) return capital;
  return `${capital.slice(0, capital.lastIndexOf(' ', MAX_NAME))}…`;
}

const GUESS_MINUTES = 5;

/**
 * Makes a rough set of steps out of a pasted recipe. It goes by times, temperatures and
 * cooking words, so the result is for checking, not for trusting.
 */
export function readRecipe(contents: string): Recipe {
  const lines = contents.split(/\r?\n/).map((l) => l.trim());
  const first = lines.find((l) => l) ?? '';
  const isTitle =
    first.length <= 60 &&
    !/[.!]$/.test(first) &&
    !NUMBERING.test(first) &&
    !INGREDIENT.test(first) &&
    ![METHOD_HEADING, INGREDIENTS_HEADING, ABOUT].some((p) => p.test(first));
  const name = isTitle ? first : '';

  const steps: ReadStep[] = [];
  let ovenTemp: number | undefined;
  for (const sentence of methodLines(lines).flatMap(sentences)) {
    if (sentence === name) continue;
    const temp = temperatureIn(sentence);
    ovenTemp = temp ?? ovenTemp;
    const minutes = minutesIn(sentence);
    // The app says when to turn the oven on, so preheating isn't a step.
    if (/^(pre-?heat|heat the oven|turn (on|up) the oven|set the oven)\b/i.test(sentence)) continue;

    const previous = steps[steps.length - 1]?.step;
    const cooking = previous && previous.appliance !== 'none' ? previous : undefined;
    const waits = WAIT.test(sentence);
    const method = METHODS.find(([p]) => p.test(sentence))?.[1];
    // "Toss in oil and roast for 30 minutes" is roasting; "Chop ready for roasting" is not.
    const prepOnly = PREP.test(sentence) && (minutes === undefined || !method);
    let appliance: Method = waits || prepOnly ? 'none' : (method ?? 'none');
    // "Cook for 10 minutes more" carries on wherever the food already is.
    if (appliance === 'none' && !waits && !prepOnly && cooking && minutes !== undefined) appliance = cooking.appliance;

    // Short asides with no time, such as "Set aside", add nothing to a plan.
    if (minutes === undefined && appliance === 'none' && !PREP.test(sentence) && !FOLLOW_ON.test(sentence) && !waits) continue;

    const carriesOn = !!cooking && (appliance === cooking.appliance || FOLLOW_ON.test(sentence) || waits);
    const handsOn = !waits && (appliance === 'none' || (appliance === 'hob' && STAY.test(sentence)));
    const hasTemp = appliance === 'oven' || appliance === 'airfryer';
    const step: Step = {
      id: newId(),
      name: shorten(sentence),
      minutes: minutes ?? GUESS_MINUTES,
      appliance,
      handsOn,
      ...(hasTemp ? { temp: temp ?? (appliance === cooking?.appliance ? cooking.temp : ovenTemp) ?? 180 } : {}),
      ...(carriesOn ? { noGap: true } : {}),
    };
    steps.push({ step, guessed: minutes === undefined });
  }

  // A preparation time given up front stands in for guesses, if the method has none of its own.
  const prep = lines.find((l) => /^prep/i.test(l));
  const prepMinutes = prep && minutesIn(prep);
  if (prepMinutes && !steps.some((s) => s.step.appliance === 'none' && s.step.handsOn)) {
    steps.unshift({ step: { id: newId(), name: 'Prepare', minutes: prepMinutes, appliance: 'none', handsOn: true }, guessed: false });
  }

  return { name, steps };
}
