/**
 * Rundschau Talk – Bauchbinde Moderation
 * OGraf-Grafik nach EBU OGraf v1 (https://ograf.ebu.io/v1/specification/docs/Specification.html)
 *
 * Aufbau (Referenz: referenz/Bauchbinde Moderation.mov, Bild für Bild vermessen):
 *   (R)  [ FRANZISKA RAMSER        GION-DURI VINCENZ ]
 *   Ein blauer Balken mit beiden Namen, keine graue Zeile.
 *
 * Gemessene Geometrie (Bildpunkte bei 1920x1080):
 *   Balken ab x = 274, y 898..969, Höhe 71, Versalhöhe 41, Grundlinie 954
 *   Polster links und rechts 22, Abstand zwischen den Namen fest 170
 *   Logo an derselben Stelle wie bei der Gäste-Bauchbinde
 *
 * Schritte (stepCount 1): playAction blendet ein, ein weiterer playAction oder stopAction blendet aus.
 * updateAction tauscht die Namen auch auf Sendung.
 */
import { RundschauGrafik, logoSvg, FARBE, FONT_FAMILY, FONT_FALLBACK, T_LOGO, W, H }
  from './gemeinsam.mjs'

const L = {
  oben: 898,
  hoehe: 71,
  links: 274,
  size: 61,                // Versalhöhe 41
  polster: 22,
  abstand: 170,            // fester Abstand zwischen den beiden Namen (gemessen 171)
  maxBreite: 1560          // längere Namen werden zusammen schmaler gesetzt
}

const T = {
  wischVerzug: T_LOGO.ring + T_LOGO.nachRing,
  wischTempo: 2.0,         // Bildpunkte je Millisekunde, wie bei der Gäste-Bauchbinde
  textAus: 100,
  boxDauer: 200,
  textEin: 140
}

export default class Moderation extends RundschauGrafik {
  SCHRITTE = 1
  MODUL_URL = import.meta.url
  DEFAULTS = { moderation1: '', moderation2: '' }

  _css () {
    return `
      :host { display: block; position: relative; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
      svg { display: block; width: 100%; height: 100%; }
      text { font-family: "${FONT_FAMILY}", ${FONT_FALLBACK}; white-space: pre;
             font-weight: 700; font-size: ${L.size}px; fill: ${FARBE.weiss}; }
    `
  }

  _svg () {
    return `
      <defs><clipPath id="wisch"><rect class="wisch" x="${L.links}" y="0" height="${H}" style="width:0px"/></clipPath></defs>
      <g class="gruppe" style="opacity:0">
        ${logoSvg()}
        <g clip-path="url(#wisch)">
          <rect class="box" x="${L.links}" fill="${FARBE.blau}" style="height:${L.hoehe}px; y:${L.oben}px; width:0px"/>
          <text class="n1" x="${L.links + L.polster}"></text>
          <text class="n2"></text>
        </g>
      </g>`
  }

  _bezug (q) {
    this._wisch = q('.wisch')
    this._box = q('.box')
    this._n1 = q('.n1')
    this._n2 = q('.n2')
  }

  _normalisieren (d) {
    const gross = s => String(s ?? '').trim().toLocaleUpperCase('de-CH')
    return { moderation1: gross(d.moderation1), moderation2: gross(d.moderation2) }
  }

  _hatInhalt () { return !!(this._data.moderation1 || this._data.moderation2) }

  _textSetzen () {
    // Ist nur ein Name gesetzt, steht er allein im Balken
    const namen = [this._data.moderation1, this._data.moderation2].filter(Boolean)
    const [a, b] = [namen[0] || '', namen[1] || '']
    this._n1.textContent = a
    this._n2.textContent = b
    this._n2.style.display = b ? '' : 'none'

    // Beide Namen zusammen einpassen: erst in voller Grösse messen, bei Bedarf gemeinsam verkleinern
    let size = L.size
    const breiten = () => {
      this._n1.style.fontSize = `${size}px`
      this._n2.style.fontSize = `${size}px`
      const w1 = a ? this._n1.getComputedTextLength() : 0
      const w2 = b ? this._n2.getComputedTextLength() : 0
      return [w1, w2, 2 * L.polster + w1 + (b ? L.abstand + w2 : 0)]
    }
    let [w1, w2, gesamt] = breiten()
    while (gesamt > L.maxBreite && size > L.size * 0.6) {
      size -= 1
      ;[w1, w2, gesamt] = breiten()
    }

    const grundlinie = L.oben + (L.hoehe + size * 0.673) / 2
    this._n1.setAttribute('y', String(grundlinie))
    this._n2.setAttribute('y', String(grundlinie))
    this._n2.setAttribute('x', String(L.links + L.polster + w1 + L.abstand))
    this._geo = { breite: Math.round(gesamt) }
    this._box.style.width = `${this._geo.breite}px`
  }

  async _ein (skip) {
    this._textSetzen()
    this._gruppe.style.opacity = '1'
    this._wisch.style.width = '0px'
    this._sichtbar = true
    await Promise.all([
      ...this._logoEin(skip),
      this._anim(this._wisch, [{ width: '0px' }, { width: `${this._geo.breite}px` }],
        { duration: Math.round(this._geo.breite / T.wischTempo), delay: T.wischVerzug, easing: 'linear' }, skip)
    ])
    this._wisch.style.width = `${W}px`
  }

  async _wechseln (skip) {
    const vorher = this._geo.breite
    await Promise.all([
      this._anim(this._n1, [{ opacity: 1 }, { opacity: 0 }], { duration: T.textAus, easing: 'linear' }, skip),
      this._anim(this._n2, [{ opacity: 1 }, { opacity: 0 }], { duration: T.textAus, easing: 'linear' }, skip)
    ])
    this._textSetzen()
    await Promise.all([
      this._anim(this._box, [{ width: `${vorher}px` }, { width: `${this._geo.breite}px` }],
        { duration: T.boxDauer, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }, skip),
      this._anim(this._n1, [{ opacity: 0 }, { opacity: 1 }],
        { duration: T.textEin, delay: T.boxDauer, easing: 'linear' }, skip),
      this._anim(this._n2, [{ opacity: 0 }, { opacity: 1 }],
        { duration: T.textEin, delay: T.boxDauer, easing: 'linear' }, skip)
    ])
  }
}
