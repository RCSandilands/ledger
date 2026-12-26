"""Makes the copy that is hosted as a claude.ai page. That site sets its own security policy and has no service worker."""
import re, shutil, sys, pathlib
root, out = pathlib.Path(__file__).resolve().parent.parent, pathlib.Path(sys.argv[1])
shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
for d in ('css', 'js', 'fonts', 'icons', 'data'): shutil.copytree(root / d, out / d)
s = (root / 'index.html').read_text()
s = re.sub(r'<meta http-equiv="Content-Security-Policy".*?>\n', '', s).replace('<link rel="manifest" href="manifest.webmanifest">', '')
s = s.replace('<title>Ledger</title>', '<title>Ledger</title>\n<meta name="claude:search" content="Ledger, a fitness, food and wellbeing tracker for phones. Log workouts with moving 3D exercise diagrams, follow training plans, keep a UK food diary with a barcode scanner, plan meals, and see progress in interactive charts. Dark green with a bright accent. Also called: gym log, calorie counter, workout tracker.">')
(out / 'index.html').write_text(s)
# claude.ai does not serve .bin files, or gzip inside a page. It compresses .csv and .json itself, so send those.
import base64, gzip, json
def swap(path, old, new):
    t = (out / path).read_text(); assert t.count(old) == 1, (path, old[:60]); (out / path).write_text(t.replace(old, new))
(out / 'data/food/uk.csv').write_text(gzip.open(root / 'data/food/uk.bin').read().decode('windows-1252'), encoding='utf-8', newline='')
swap('js/lib/food-worker.js', 'uk.bin', 'uk.csv')
swap('js/lib/food-worker.js', "fill(new TextDecoder('windows-1252').decode(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));", 'fill(await r.text());')
B64 = "fetch(new URL('%s', %s)).then(r => r.json()).then(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer)"
for f in ('data/athlete.bin', 'js/vendor/zxing_reader.wasm'):
    (out / f).with_suffix('.json' if 'wasm' in f else '.b64.json').write_text(json.dumps(base64.b64encode((root / f).read_bytes()).decode())); (out / f).unlink()
(out / 'data/food/uk.bin').unlink()
# That site lets a page reach nothing else, so routes are drawn without streets there and the map code is not needed.
for f in ('maplibre.js', 'maplibre-worker.js'): (out / 'js/vendor' / f).unlink()
swap('js/ui/athlete.js', "fetch(new URL('athlete.bin', base)).then(r => r.arrayBuffer())", B64 % ('athlete.b64.json', 'base'))
swap('js/screens/scan.js', "url = new URL('../vendor/zxing_reader.wasm', import.meta.url).href;", "wasmBinary = await " + B64 % ('../vendor/zxing_reader.json', 'import.meta.url') + ";")
swap('js/screens/scan.js', "locateFile: (p, pre) => p.endsWith('.wasm') ? url : pre + p", 'wasmBinary')
