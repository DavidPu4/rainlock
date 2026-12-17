import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write } from 'node:fs'
const txt = (file) => read(file, 'utf8'),
  data = (file, type) => 'data:' + type + ';base64,' + read(file).toString('base64')
const fonts = [
  ['Anton', 'anton', 400],
  ['Barlow', 'barlow-condensed', 600],
  ['Barlow', 'barlow-condensed', 700],
  ['Mono', 'ibm-plex-mono', 500],
]
const fontsRoot = 'node_modules/@fontsource/'
const css =
  fonts
    .map(
      ([family, name, weight]) =>
        '@font-face{font-family:' +
        family +
        ';font-weight:' +
        weight +
        ';font-display:swap;src:url(' +
        data(fontsRoot + name + '/files/' + name + '-latin-' + weight + '-normal.woff2', 'font/woff2') +
        ") format('woff2')}",
    )
    .join('') + txt('src/style.css').replaceAll('COVER_WEBP', data('assets/quarantine.webp', 'image/webp'))
const license = ['three', '@fontsource/anton', '@fontsource/barlow-condensed', '@fontsource/ibm-plex-mono']
  .map((p) => p + '\n' + txt('node_modules/' + p + '/LICENSE'))
  .join('\n\n')
const pack = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: ['es2020'],
  legalComments: 'none',
})
const html = txt('src/index.html')
  .replace('/*STYLE*/', () => css)
  .replace('/*CODE*/', () => pack.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('<!--LICENSING-->', () => '<!--\n' + license.replace(/-->/g, '-- >') + '\n-->')
write('RAINLOCK.html', html)
write('docs/index.html', html)
console.log('Built RAINLOCK.html: ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
