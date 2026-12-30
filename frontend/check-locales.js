// Fails the build when a language lacks a phrase from the public pages. The admin area is English only.
// The names in map/style.js only hide labels of the street map.
// Rule: any 'quoted' text starting with a capital letter or {placeholder} in these files is shown to people,
// and so is any text written directly inside t( ).
import { readdirSync, readFileSync } from 'node:fs'

const files = readdirSync('src', { recursive: true }).map((f) => `src/${f}`).filter((f) => /\.jsx?$/.test(f) && !/AdminPage\.jsx$|src.admin|map.style\.js$|components.ui/.test(f))
const used = new Set([
  'PACS', 'MD / CEO', 'pH', 'kg', 'km', 'litre', 'piece', 'tonne', 'tonnes', 'hours',
  // Messages the server sends to the public pages.
  'Please sign in', 'Wrong email or password', 'An account with that email already exists', 'Your current password is not correct', 'Profile not found',
  'This trip link is not valid any more', 'Add a phone number to get SMS alerts', 'Photos can be up to 8 MB', 'That file is not a JPEG, PNG or WebP photo we can read',
  'Listing not found', 'Deal not found', 'The buyer has already answered your quote', 'You have already answered this quote', 'This enquiry was cancelled',
  'Your profile must be approved before you can send a quote', 'One of the producers you chose is no longer on the site', 'You can add up to 8 photos',
  'Leave out phone numbers and email addresses. Our team passes on contact details when needed', 'Choose pickup, delivery or both',
  'The smallest order cannot be more than the quantity you have', 'This producer does not offer that', 'You cannot order from yourself', 'You cannot quote for your own request', 'Producers’ profiles', 'Demonstration data',
  'Enter a valid email address', 'Web addresses must start with http:// or https://', 'This trip has ended', 'This trip is not running',
  'Requirement not found', 'Offer not found', 'Commodity not found', 'Driver not found', 'You have already reviewed this order',
  'The animals giving milk cannot be more than the animals you keep', 'Enter the number of trees or the area', 'This is more than the capacity', 'The date cannot be in the past', 'The vehicle cannot come back before it leaves',
  'The start and the end are the same place', 'Our team has to approve this profile before you can share transport', 'Our team has already arranged this load. Send them a message to change it',
  'Our team has already arranged a load for this vehicle. Send them a message to change it', 'This is no longer available. Open this page again to see the latest', 'Haul not found', 'Facility not found',
  // Units and choices the rule below does not see, because they start with a small letter or a number.
  'litres', 'kg a day', 'machines', 'hives', '1 day earlier or later', '2 days earlier or later', '3 days earlier or later',
])
for (const file of files) {
  const code = readFileSync(file, 'utf8')
  for (const [, inside] of code.matchAll(/\bt\(((?:'[^'\n]*'|[^(){}'\n])*)/g)) {
    for (const [, text] of inside.matchAll(/(?:^|[?:] )'([^'\n]+)'/g)) used.add(text)
  }
  for (const [, text] of code.matchAll(/(?:'|\b(?!className|href|to|src|d|key)\w+=")([A-Z{][^'"\n]*)['"]/g)) {
    if (!/^[A-Z]+$|^M\d|^Escape$|^Content-Type$|^Value error|^Boundaries: |^(Multi)?Polygon$|^Feature(Collection)?$|^Noto Sans|^English$|^AskKisan|^Ask Kisan AI$|^\w+\.\w+$/.test(text)) used.add(text)
  }
}

if (process.argv[2] === 'list') console.log(JSON.stringify([...used].sort()))
else {
  const placeholders = (text) => String(text.match(/\{\w+\}/g)?.sort())
  let wrong = 0
  for (const lang of ['ne', 'hi', 'bn']) {
    const words = JSON.parse(readFileSync(`src/locales/${lang}.json`, 'utf8'))
    for (const text of used) {
      if (words[text] && placeholders(words[text]) === placeholders(text)) continue
      console.error(`${lang}: missing or wrong {placeholder}: ${text}`)
      wrong++
    }
  }
  if (wrong) process.exit(1)
  console.log(`Languages complete: ${used.size} phrases`)
}
