import { readFileSync, writeFileSync } from 'node:fs'

// Preserve dependency attributions in the portable file as well as the web build.
const file = 'dist/index.html'
const imagery = [
  'Texturas de la Tierra · NASA Earth Observatory',
  'Blue Marble: Next Generation · Reto Stöckli, NASA Earth Observatory (julio de 2004)',
  'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/',
  'The Blue Marble · Reto Stöckli y Robert Simmon, NASA Earth Observatory (nubes, 2002)',
  'https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/',
  'Black Marble 2016 · NASA Earth Observatory (luces nocturnas)',
  'https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/',
].join('\n')
const licenses = [
  'three',
  '@fontsource/jersey-10',
  '@fontsource/barlow-condensed',
  '@fontsource/chakra-petch',
  '@fontsource/press-start-2p',
  '@fontsource/space-grotesk',
]
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
const compiled = readFileSync(file, 'utf8')
if (/(?:src|href)="(?:\.\/|https?:|\/src\/)/.test(compiled)) {
  throw new Error('El HTML necesita un recurso externo.')
}
const html = compiled.replace(
  '</body>',
  () => '<template id="licencias"><pre>' + imagery + '\n\n' + licenses + '</pre></template></body>',
)
writeFileSync(file, html)
writeFileSync('Starfall.html', html)
