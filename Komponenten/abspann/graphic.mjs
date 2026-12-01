/**
 * Rundschau Talk – Abspann
 * OGraf-Grafik nach EBU OGraf v1 (https://ograf.ebu.io/v1/specification/docs/Specification.html)
 *
 * Aufbau (Referenz: referenz/Abspann.mov, Bild für Bild vermessen):
 *   (R) [ Redaktion     Regie                  Herstellung        2026 SRF ]
 *       [ Rahel Sahli   Christine Rauschmeier  Studio Bundeshaus           ]
 *   danach, stehend:
 *   (R) [ srf.ch/rundschautalk ]
 *       [ 23. September 2026   ]
 *
 * Der Abspann ist ein Lauftext: die Mitarbeiterzeilen laufen einmal von rechts nach links
 * durch den Balken, danach schiebt sich die Schlusskarte von links herein und bleibt stehen.
 * Ausgeblendet wird erst auf Befehl (stopAction) – die Grafik läuft nicht von selbst aus.
 *
 * Gemessene Geometrie (Bildpunkte bei 1920x1080):
 *   Balken weiss ab x = 274 bis zum rechten Bildrand (angeschnitten), y 876..978, Höhe 102
 *   Lauftext beschnitten ab x = 293
 *   zwei Zeilen gleicher Grösse, Versalhöhe 27, Grundlinien 920 und 964
 *   Spaltenabstand 56; Jahreszahl fett, Grundlinie 948; SRF-Signet 86 x 55 ab y 904
 *   Logo an derselben Stelle wie bei den Bauchbinden
 */
import { RundschauGrafik, logoSvg, FARBE, FONT_FAMILY, FONT_FALLBACK, T_LOGO, CAP, W, H }
  from './gemeinsam.mjs'

const L = {
  balkenLinks: 274,
  oben: 876,
  hoehe: 102,
  clipLinks: 296,          // hier wird der Lauftext beschnitten (Balken + 22 Polster wie bei der Bauchbinde)
  size: 40,                // Versalhöhe 27
  zeile1: 44,              // Grundlinie der oberen Zeile ab Balkenoberkante
  zeile2: 88,              // Grundlinie der unteren Zeile
  spalte: 56,              // Abstand zwischen den Spalten
  jahrSize: 40,
  jahrGrundlinie: 72,      // ab Balkenoberkante
  signetBreite: 86,
  signetHoehe: 55,
  signetOben: 28,          // ab Balkenoberkante
  signetAbstand: 16,       // zwischen Jahreszahl und Signet
  // Textlinke: dieselbe Linie wie der Beschnitt. Die Schlusskarte fährt also genau bis an
  // den linken Rand des Textfelds und bleibt dort stehen (gemessen 299).
  karteLinks: 296
}

const T = {
  balkenVerzug: T_LOGO.ring + T_LOGO.nachRing,
  balkenDauer: 300,        // der Balken ist immer gleich breit, darum feste Dauer
  laufTempo: 0.805,        // Bildpunkte je Millisekunde (gemessen 32.2 je Bild bei 25 fps)
  karteTempo: 0.925,       // die Schlusskarte kommt etwas schneller (gemessen 37 je Bild)
  textAus: 100,
  textEin: 140
}

export default class Abspann extends RundschauGrafik {
  SCHRITTE = 1
  MODUL_URL = import.meta.url
  DEFAULTS = { redaktion: '', regie: '', herstellung: 'Studio Bundeshaus', jahr: '', url: 'srf.ch/rundschautalk', datum: '' }

  _css () {
    return `
      :host { display: block; position: relative; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
      svg { display: block; width: 100%; height: 100%; }
      text { font-family: "${FONT_FAMILY}", ${FONT_FALLBACK}; white-space: pre; fill: ${FARBE.dunkel};
             font-weight: 400; font-size: ${L.size}px; }
      .fett { font-weight: 700; }
      .signet-text { fill: ${FARBE.weiss}; font-weight: 700; font-size: 34px; }
    `
  }

  _svg () {
    return `
      <defs>
        <clipPath id="balken"><rect class="balken-clip" x="${L.balkenLinks}" y="${L.oben}"
          height="${L.hoehe}" style="width:0px"/></clipPath>
        <clipPath id="lauf"><rect x="${L.clipLinks}" y="${L.oben}" width="${W - L.clipLinks}" height="${L.hoehe}"/></clipPath>
      </defs>
      <g class="gruppe" style="opacity:0">
        ${logoSvg()}
        <g clip-path="url(#balken)">
          <rect class="balken" x="${L.balkenLinks}" y="${L.oben}" width="${W - L.balkenLinks}"
                height="${L.hoehe}" fill="${FARBE.flaeche}"/>
        </g>
        <g clip-path="url(#lauf)">
          <g class="lauf" style="transform:translateX(0px)"></g>
          <g class="karte" style="transform:translateX(0px); opacity:0">
            <text class="karte1 fett" x="${L.karteLinks}" y="${L.oben + L.zeile1}"></text>
            <text class="karte2" x="${L.karteLinks}" y="${L.oben + L.zeile2}"></text>
          </g>
        </g>
      </g>`
  }

  _bezug (q) {
    this._balkenClip = q('.balken-clip')
    this._lauf = q('.lauf')
    this._karte = q('.karte')
    this._karte1 = q('.karte1')
    this._karte2 = q('.karte2')
  }

  _normalisieren (d) {
    const t = s => String(s ?? '').trim()
    return {
      redaktion: t(d.redaktion), regie: t(d.regie), herstellung: t(d.herstellung),
      jahr: t(d.jahr), url: t(d.url), datum: t(d.datum)
    }
  }

  _hatInhalt () {
    const d = this._data
    return !!(d.redaktion || d.regie || d.herstellung || d.url)
  }

  /** Baut den Lauftext neu auf: je Spalte Titel oben, Wert unten; rechts Jahreszahl und Signet. */
  _textSetzen () {
    const d = this._data
    const spalten = [['Redaktion', d.redaktion], ['Regie', d.regie], ['Herstellung', d.herstellung]]
      .filter(([, wert]) => wert)

    this._lauf.innerHTML = spalten.map(([titel, wert], i) =>
      `<text class="t${i}" y="${L.oben + L.zeile1}">${esc(titel)}</text>` +
      `<text class="w${i}" y="${L.oben + L.zeile2}">${esc(wert)}</text>`).join('') +
      (d.jahr ? `<text class="jahr fett" y="${L.oben + L.jahrGrundlinie}">${esc(d.jahr)}</text>
                 <rect class="signet" y="${L.oben + L.signetOben}" width="${L.signetBreite}"
                       height="${L.signetHoehe}" fill="${FARBE.rot}"/>
                 <text class="signet-text" y="${L.oben + L.signetOben + L.signetHoehe / 2 + 34 * CAP / 2}">SRF</text>` : '')

    // Spalten nacheinander setzen, Breite richtet sich nach der längeren der beiden Zeilen
    let x = L.karteLinks
    for (let i = 0; i < spalten.length; i++) {
      const t = this._lauf.querySelector(`.t${i}`)
      const w = this._lauf.querySelector(`.w${i}`)
      t.setAttribute('x', String(x))
      w.setAttribute('x', String(x))
      x += Math.max(t.getComputedTextLength(), w.getComputedTextLength()) + L.spalte
    }
    if (d.jahr) {
      const jahr = this._lauf.querySelector('.jahr')
      jahr.setAttribute('x', String(x))
      x += jahr.getComputedTextLength() + L.signetAbstand
      const signet = this._lauf.querySelector('.signet')
      const signetText = this._lauf.querySelector('.signet-text')
      signet.setAttribute('x', String(x))
      signetText.setAttribute('x', String(x + L.signetBreite / 2))
      signetText.setAttribute('text-anchor', 'middle')
      x += L.signetBreite
    }
    this._laufBreite = Math.max(0, x - L.karteLinks)

    this._karte1.textContent = d.url
    this._karte2.textContent = d.datum
    this._karte2.style.display = d.datum ? '' : 'none'
    this._karteBreite = Math.max(this._karte1.getComputedTextLength(),
      d.datum ? this._karte2.getComputedTextLength() : 0)
  }

  async _ein (skip) {
    this._textSetzen()
    this._gruppe.style.opacity = '1'
    this._balkenClip.style.width = '0px'
    this._lauf.style.transform = `translateX(${W - L.karteLinks}px)`
    this._karte.style.opacity = '0'
    this._sichtbar = true

    // 1. Ring und Balken
    await Promise.all([
      ...this._logoEin(skip),
      this._anim(this._balkenClip, [{ width: '0px' }, { width: `${W - L.balkenLinks}px` }],
        { duration: T.balkenDauer, delay: T.balkenVerzug, easing: 'linear' }, skip)
    ])

    // Lauftext und Schlusskarte dauern je nach Textmenge mehrere Sekunden. Die oGraf-Richtlinie
    // verlangt, dass playAction dann früh antwortet – sonst läuft der Renderer in eine Zeitgrenze.
    // Also hier nicht mehr warten, sondern den Rest weiterlaufen lassen.
    this._rest = (async () => {
      // 2. Mitarbeiterzeilen laufen einmal durch: von rechts herein bis links hinaus
      if (this._laufBreite > 0) {
        const von = W - L.karteLinks
        const bis = -(L.karteLinks - L.clipLinks + this._laufBreite)
        await this._anim(this._lauf, [{ transform: `translateX(${von}px)` }, { transform: `translateX(${bis}px)` }],
          { duration: Math.round((von - bis) / T.laufTempo), easing: 'linear' }, skip)
      }
      // 3. Schlusskarte schiebt sich von links herein und bleibt stehen
      const weg = L.karteLinks - L.clipLinks + this._karteBreite
      this._karte.style.opacity = '1'
      await this._anim(this._karte, [{ transform: `translateX(${-weg}px)` }, { transform: 'translateX(0px)' }],
        { duration: Math.round(weg / T.karteTempo), easing: 'linear' }, skip)
    })()
    if (skip) await this._rest
  }

  /** Auf Sendung: nur die Schlusskarte lässt sich sinnvoll tauschen, der Lauftext ist durch. */
  async _wechseln (skip) {
    await Promise.all([
      this._anim(this._karte1, [{ opacity: 1 }, { opacity: 0 }], { duration: T.textAus, easing: 'linear' }, skip),
      this._anim(this._karte2, [{ opacity: 1 }, { opacity: 0 }], { duration: T.textAus, easing: 'linear' }, skip)
    ])
    this._textSetzen()
    await Promise.all([
      this._anim(this._karte1, [{ opacity: 0 }, { opacity: 1 }], { duration: T.textEin, easing: 'linear' }, skip),
      this._anim(this._karte2, [{ opacity: 0 }, { opacity: 1 }], { duration: T.textEin, easing: 'linear' }, skip)
    ])
  }
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
