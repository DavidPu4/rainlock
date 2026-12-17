import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const game = new URL('../RAINLOCK.html', import.meta.url)
const app = createServer((req, res) => {
  if (!['/', '/RAINLOCK.html'].includes(req.url.split('?')[0]) || !['GET', 'HEAD'].includes(req.method))
    return res.writeHead(404).end()
  const content = readFileSync(game)
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': content.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(req.method === 'HEAD' ? undefined : content)
})
app.listen(Number(process.env.PORT) || 4377, '127.0.0.1', () =>
  console.log('RAINLOCK on http://127.0.0.1:' + app.address().port + '/'),
)
