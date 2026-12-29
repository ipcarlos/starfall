import { readFileSync, writeFileSync } from 'node:fs'

// Preserve dependency attributions in the portable file as well as the web build.
const file = 'dist/index.html'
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
  () => '<template id="licencias"><pre>' + licenses + '</pre></template></body>',
)
writeFileSync(file, html)
writeFileSync('Starfall.html', html)
