/*
 * Icona dell'app e schermata di avvio generate da UN solo file: android-app/icon/icon.png
 * (quadrato, consigliato 1024×1024; se non è quadrato si usa il quadrato centrale).
 * Per cambiare icona basta sostituire quel file su GitHub: la build la rigenera in tutte le misure.
 *
 * Produce (in android/app/src/main/res, condiviso con Wear OS):
 *  - mipmap-*dpi/ic_launcher.png (angoli arrotondati), ic_launcher_round.png (cerchio),
 *    ic_launcher_foreground.png (icona adattiva, contenuto nella zona sicura)
 *  - values/ic_launcher_background.xml (colore di fondo dell'icona adattiva = colore dell'angolo dell'immagine)
 *  - drawable-port-* / drawable-land-* /splash.png (nero con l'icona al centro, Android < 12)
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const appRoot = path.resolve(__dirname, '..');
const SRC = path.join(appRoot, 'icon', 'icon.png');
const RES = path.join(appRoot, 'android', 'app', 'src', 'main', 'res');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const SPLASH_BG = [0, 0, 0];

function readPng(file) { return PNG.sync.read(fs.readFileSync(file)); }

/** Quadrato centrale dell'immagine, in RGBA float */
function squareOf(img) {
    const s = Math.min(img.width, img.height);
    const ox = Math.floor((img.width - s) / 2), oy = Math.floor((img.height - s) / 2);
    const out = new Float32Array(s * s * 4);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const i = ((oy + y) * img.width + ox + x) * 4, o = (y * s + x) * 4;
        for (let k = 0; k < 4; k++) out[o + k] = img.data[i + k];
    }
    return { size: s, data: out };
}

/** Ridimensionamento a media d'area (in giù) o bilineare (in su), alfa premoltiplicato */
function resize(sq, n) {
    const out = new Float32Array(n * n * 4);
    const r = sq.size / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let acc = [0, 0, 0, 0], wsum = 0;
        if (r >= 1) {
            const x0 = x * r, x1 = x0 + r, y0 = y * r, y1 = y0 + r;
            for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) {
                const wy = Math.min(y1, sy + 1) - Math.max(y0, sy);
                for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
                    const w = wy * (Math.min(x1, sx + 1) - Math.max(x0, sx));
                    const i = (Math.min(sy, sq.size - 1) * sq.size + Math.min(sx, sq.size - 1)) * 4;
                    const a = sq.data[i + 3] / 255;
                    acc[0] += sq.data[i] * a * w; acc[1] += sq.data[i + 1] * a * w; acc[2] += sq.data[i + 2] * a * w; acc[3] += a * w;
                    wsum += w;
                }
            }
        } else {
            const fx = Math.max(0, (x + 0.5) * r - 0.5), fy = Math.max(0, (y + 0.5) * r - 0.5);
            const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
            [[ix, iy, (1 - tx) * (1 - ty)], [ix + 1, iy, tx * (1 - ty)], [ix, iy + 1, (1 - tx) * ty], [ix + 1, iy + 1, tx * ty]].forEach(([sx, sy, w]) => {
                const i = (Math.min(sy, sq.size - 1) * sq.size + Math.min(sx, sq.size - 1)) * 4;
                const a = sq.data[i + 3] / 255;
                acc[0] += sq.data[i] * a * w; acc[1] += sq.data[i + 1] * a * w; acc[2] += sq.data[i + 2] * a * w; acc[3] += a * w;
                wsum += w;
            });
        }
        const o = (y * n + x) * 4, a = acc[3];
        out[o] = a ? acc[0] / a : 0; out[o + 1] = a ? acc[1] / a : 0; out[o + 2] = a ? acc[2] / a : 0; out[o + 3] = (a / wsum) * 255;
    }
    return { size: n, data: out };
}

/** Copertura (0..1) del pixel per una maschera ad angoli arrotondati (radius 0.5 = cerchio), con 4×4 campioni */
function maskAt(x, y, n, radius) {
    const rr = radius * n;
    let hit = 0;
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const px = x + (sx + 0.5) / 4, py = y + (sy + 0.5) / 4;
        const cx = Math.min(Math.max(px, rr), n - rr), cy = Math.min(Math.max(py, rr), n - rr);
        if ((px - cx) ** 2 + (py - cy) ** 2 <= rr * rr) hit++;
    }
    return hit / 16;
}

function writePng(file, w, h, fill) {
    const png = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const px = fill(x, y), o = (y * w + x) * 4;
        for (let k = 0; k < 4; k++) png.data[o + k] = Math.max(0, Math.min(255, Math.round(px[k])));
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, PNG.sync.write(png));
}

function pixel(img, x, y) { const o = (y * img.size + x) * 4; return [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]]; }

function over(bg, fg) {   // fg RGBA su bg RGB
    const a = fg[3] / 255;
    return [bg[0] * (1 - a) + fg[0] * a, bg[1] * (1 - a) + fg[1] * a, bg[2] * (1 - a) + fg[2] * a, 255];
}

function main() {
    if (!fs.existsSync(SRC)) throw new Error('Icona mancante: ' + path.relative(process.cwd(), SRC));
    if (!fs.existsSync(RES)) throw new Error('Progetto Android assente: eseguire prima npx cap add/sync android.');
    const sq = squareOf(readPng(SRC));
    const corner = pixel(sq, 0, 0);
    const bgColor = corner[3] > 200 ? corner.slice(0, 3) : SPLASH_BG;
    const hex = '#' + bgColor.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

    for (const [d, f] of Object.entries(DENS)) {
        const n = Math.round(48 * f);
        const ic = resize(sq, n);
        writePng(path.join(RES, `mipmap-${d}`, 'ic_launcher.png'), n, n, (x, y) => { const p = pixel(ic, x, y); return [p[0], p[1], p[2], p[3] * maskAt(x, y, n, 0.18)]; });
        writePng(path.join(RES, `mipmap-${d}`, 'ic_launcher_round.png'), n, n, (x, y) => { const p = pixel(ic, x, y); return [p[0], p[1], p[2], p[3] * maskAt(x, y, n, 0.5)]; });
        // icona adattiva: 108 dp, l'immagine occupa i 72 dp visibili al centro
        const fn = Math.round(108 * f), inner = Math.round(72 * f), off = Math.round((fn - inner) / 2);
        const fic = resize(sq, inner);
        writePng(path.join(RES, `mipmap-${d}`, 'ic_launcher_foreground.png'), fn, fn, (x, y) => {
            const ix = x - off, iy = y - off;
            return ix >= 0 && iy >= 0 && ix < inner && iy < inner ? pixel(fic, ix, iy) : [0, 0, 0, 0];
        });
    }
    fs.writeFileSync(path.join(RES, 'values', 'ic_launcher_background.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${hex}</color>\n</resources>\n`);

    // schermate di avvio (Android < 12): stesse dimensioni dei file esistenti, nero con l'icona al centro
    let splashes = 0;
    for (const dir of fs.readdirSync(RES).filter(n => /^drawable(-(port|land))?(-[a-z]+dpi)?$/.test(n))) {
        const file = path.join(RES, dir, 'splash.png');
        if (!fs.existsSync(file)) continue;
        const { width: w, height: h } = readPng(file);
        const n = Math.round(Math.min(w, h) * 0.32), ox = Math.round((w - n) / 2), oy = Math.round((h - n) / 2);
        const ic = resize(sq, n);
        writePng(file, w, h, (x, y) => {
            const ix = x - ox, iy = y - oy;
            if (ix < 0 || iy < 0 || ix >= n || iy >= n) return [...SPLASH_BG, 255];
            const p = pixel(ic, ix, iy);
            return over(SPLASH_BG, [p[0], p[1], p[2], p[3] * maskAt(ix, iy, n, 0.5)]);
        });
        splashes++;
    }
    console.log(`Icona generata da icon/icon.png (fondo adattivo ${hex}); ${splashes} schermate di avvio aggiornate.`);
}

main();
