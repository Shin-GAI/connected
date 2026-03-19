export const PASS_SUCCESS_LINES: string[] = [
  'Sent.',
  'On its way.',
  'Carried.',
  'It keeps going.',
  'Someone new will read this.',
  'Moving.',
  'Across the world now.',
  'You kept it alive.',
  'Thank you.',
  'It travels on.',
  'One more person will read this today.',
  'Somewhere, someone is waiting.',
  'It continues.',
  'Quietly passed.',
  'The chain holds.',
  'You passed the light.',
  'Off it goes.',
  'Still moving.',
  'Another hand, another country.',
  'You were part of this.',
  'Delivered.',
  'Gently forwarded.',
  'The sentence breathes.',
  'Another reader found.',
  'You helped it reach further.',
  'Passed with care.',
  'Still travelling.',
  'It lives a little longer.',
  'Shared quietly.',
  'Someone across the world will see this.',
  'You added a moment to someone\'s day.',
  'The distance closes.',
  'A small connection made.',
  'Moving through time zones now.',
  'You were here for this.',
  'The world is a little smaller.',
  'Quietly carried.',
  'It found another reader.',
  'The sentence goes on.',
  'You were part of the journey.',
]

export const DAILY_WRAP_TEMPLATES = [
  (n: number, m: number) => `Yesterday, you helped ${n} people feel a little less alone.`,
  (n: number, m: number) => `Your words travelled to ${m} countries while you slept.`,
  (n: number, m: number) => `${n} people carried something of yours yesterday.`,
  (n: number, m: number) => `Quietly, your sentence reached ${m} different countries.`,
  (n: number, m: number) => `You were part of ${n} people's day yesterday.`,
  (n: number, m: number) => `Yesterday's sentence found ${n} readers across the world.`,
  (n: number, m: number) => `Something you wrote touched ${m} countries in a single day.`,
  (n: number, m: number) => `${n} strangers read your words and passed them on.`,
  (n: number, m: number) => `In 24 hours, your sentence crossed ${m} countries.`,
  (n: number, m: number) => `Yesterday you sent, and ${n} people received.`,
]

export const SHARE_CARD_LINES = [
  (n: number, m: number) => `${n} people. ${m} countries. One sentence.`,
  (n: number, m: number) => `Sent once. Carried by ${n} people across ${m} countries.`,
  (n: number, m: number) => `${m} countries in 24 hours.`,
  (n: number, m: number) => `One sentence reached ${n} people today.`,
  (n: number, m: number) => `${n} strangers were part of this.`,
  (n: number, m: number) => `From one person to ${n} people. Quietly.`,
  (n: number, m: number) => `Carried across ${m} countries by strangers.`,
  (n: number, m: number) => `${n} people. No algorithm. Just passing it on.`,
  (n: number, m: number) => `One sentence. ${m} countries. 24 hours.`,
  (n: number, m: number) => `Sent once. Read ${n} times. Still going.`,
]

export function getRandomPassLine(): string {
  return PASS_SUCCESS_LINES[Math.floor(Math.random() * PASS_SUCCESS_LINES.length)]
}

export function getDailyWrapLine(variant: number, totalPeople: number, totalCountries: number): string {
  const fn = DAILY_WRAP_TEMPLATES[(variant - 1) % DAILY_WRAP_TEMPLATES.length]
  return fn(totalPeople, totalCountries)
}

export function getShareCardLine(variant: number, people: number, countries: number): string {
  const fn = SHARE_CARD_LINES[(variant - 1) % SHARE_CARD_LINES.length]
  return fn(people, countries)
}
