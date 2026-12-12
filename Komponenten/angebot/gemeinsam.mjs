/**
 * Gemeinsames Modul aller Rundschau-Talk-Grafiken.
 *
 * Wird von verteilen.py in jede Grafik als «gemeinsam.mjs» kopiert – jede oGraf-Grafik muss
 * laut EBU-Richtlinie ein vollständiges Paket sein, deshalb Kopien statt Verknüpfungen.
 * Gepflegt wird die Datei nur hier: Komponenten/_gemeinsam/js/gemeinsam.mjs
 *
 * Enthält, was in allen Grafiken gleich ist: Farben, Schriften, das Rundschau-Logo samt
 * Zeichen-Animation und den oGraf-Lebenszyklus (load/dispose/play/stop/update/custom).
 */

export const W = 1920
export const H = 1080

// Versalhöhe der SRG SSR Type im Verhältnis zur Schriftgrösse (gemessen: 67.3 bei 100 px).
// Damit stehen Versalien in einer Box mittig, auch wenn ein langer Text kleiner gesetzt wird.
export const CAP = 0.673

export const FARBE = {
  blau: '#0070c8',         // gemessen #0070c5 … #0071cc
  weiss: '#ffffff',
  flaeche: '#fbfbfb',      // helle Fläche (Funktionszeile, Abspannbalken)
  grau: '#808080',         // Funktionstext der Bauchbinde
  dunkel: '#1f1f1f',       // Text im Abspann
  rot: '#d0213c',          // SRF-Signet
  logo: '#ffffff'
}

export const FONT_FAMILY = 'Rundschau Text'
export const FONT_FALLBACK = '"SRG SSR Type Text", "SRG SSR Type", "Helvetica Neue", Arial, sans-serif'

// Das Logo sitzt in allen drei Grafiken an derselben Stelle (in allen Referenzen nachgemessen).
export const LOGO = { x: 192, y: 928.5, aussen: 64, strich: 17 }

const ringMitte = LOGO.aussen - LOGO.strich / 2
export const RING_UMFANG = 2 * Math.PI * ringMitte

// Kreis ab 12 Uhr gegen den Uhrzeigersinn, damit er sich in dieser Richtung zeichnet
const RING_PFAD = `M${LOGO.x} ${LOGO.y - ringMitte}` +
  ` A${ringMitte} ${ringMitte} 0 1 0 ${LOGO.x} ${LOGO.y + ringMitte}` +
  ` A${ringMitte} ${ringMitte} 0 1 0 ${LOGO.x} ${LOGO.y - ringMitte}`

// Das R aus der Referenz nachgezeichnet, Koordinaten im 128er-Quadrat des Kreises.
// Liegt das offizielle Logo als Vektor vor, kann dieser Pfad eins zu eins ersetzt werden.
const R_PFAD = 'M43 36.5 H70 C78.5 36.5 85 42.5 85 52 V58 C85 65 82 68.5 76.5 70.5' +
  ' L89 91 H72.5 L62.5 70.5 C63.5 64.5 65.5 60 70.5 57 V52.5 C70.5 50 66 48.5 57 48 V91 H43 Z'

// Zeiten der Logo-Animation, in allen Referenzen gleich
export const T_LOGO = {
  ring: 320,        // der Ring zeichnet sich gleichmässig
  rVerzug: 160,     // das R blendet in der zweiten Hälfte ein
  rDauer: 160,
  nachRing: 40      // Pause, bis der Balken aufwischt
}

export const T_AUS = 240   // Ausblenden, ease-out (in beiden Bauchbinden gemessen)

/** Markup des Logos (Ring + R). Beide Teile werden einzeln animiert. */
export function logoSvg () {
  return `<g class="logo">
      <path class="ring" d="${RING_PFAD}" fill="none" stroke="${FARBE.logo}" stroke-width="${LOGO.strich}"
            style="stroke-dasharray:${RING_UMFANG}px; stroke-dashoffset:${RING_UMFANG}px"/>
      <path class="r" d="${R_PFAD}" fill="${FARBE.logo}" style="opacity:0"
            transform="translate(${LOGO.x - LOGO.aussen} ${LOGO.y - LOGO.aussen})"/>
    </g>`
}

/** Schriften aus fonts/fonts.json. Fehlende Dateien werden übersprungen (Rückfall: Systemschrift). */
export async function schriftenLaden (modulUrl) {
  try {
    const basis = new URL('./fonts/', modulUrl)
    const r = await fetch(new URL('fonts.json', basis))
    if (!r.ok) return
    const liste = await r.json()
    await Promise.all((liste.schriften || []).map(async f => {
      try {
        const face = new FontFace(FONT_FAMILY, `url("${new URL(f.datei, basis)}")`,
          { weight: String(f.gewicht || 400), style: f.stil || 'normal' })
        await Promise.race([face.load(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeit')), 3000))])
        document.fonts.add(face)
      } catch (e) { /* Datei fehlt oder ungültig: Rückfallschrift */ }
    }))
  } catch (e) { /* keine fonts.json */ }
}

/**
 * Basis aller Grafiken: oGraf-Lebenszyklus, Warteschlange und Animationshilfen.
 *
 * Eine Unterklasse liefert:
 *   SCHRITTE        Anzahl Schritte (muss zu stepCount im Manifest passen)
 *   _css()          Stylesheet
 *   _svg()          Inhalt des <svg>, meist logoSvg() plus eigene Teile
 *   _bezug()        Elemente merken (wird nach dem Aufbau aufgerufen)
 *   _normalisieren(daten)
 *   _hatInhalt()    false = die Grafik bleibt aus (z. B. leerer Name)
 *   _textSetzen()
 *   _ein(skip, schritt)
 *   _aus(skip)
 *   _zuSchritt(ziel, skip)   nur bei SCHRITTE > 1
 *   _wechseln(skip)          Text tauschen, während die Grafik auf Sendung ist
 *
 * Geometrie wird durchgehend über style gesetzt, nicht über Attribute: die Animationen
 * schreiben mit commitStyles() Inline-Styles, die Attribute sonst überstimmen würden.
 */
export class RundschauGrafik extends HTMLElement {
  SCHRITTE = 1

  constructor () {
    super()
    this._data = {}
    this._step = undefined
    this._sichtbar = false
    this._laufend = new Set()
    this._warteschlange = Promise.resolve()
  }

  // ---------------- oGraf: Pflichtmethoden ----------------

  async load (params) {
    this._data = this._normalisieren({ ...this.DEFAULTS, ...(params?.data || {}) })
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' })
    this.shadowRoot.innerHTML = `<style>${this._css()}</style>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
        ${this._svg()}
      </svg>`
    const q = s => this.shadowRoot.querySelector(s)
    this._gruppe = q('.gruppe')
    this._ring = q('.ring')
    this._r = q('.r')
    this._bezug(q)
    await schriftenLaden(this.MODUL_URL)
    this._textSetzen()
    return { statusCode: 200, statusMessage: 'Geladen' }
  }

  async dispose () {
    this._alleAnimationenBeenden()
    if (this.shadowRoot) this.shadowRoot.innerHTML = ''
    return { statusCode: 200, statusMessage: 'Entladen' }
  }

  playAction (params = {}) {
    return this._einreihen(async () => {
      const skip = !!params.skipAnimation
      const ziel = (Number.isInteger(params.goto) && params.goto >= 0)
        ? params.goto
        : (this._step ?? -1) + (Number.isInteger(params.delta) ? params.delta : 1)
      if (ziel >= this.SCHRITTE || !this._hatInhalt()) {
        await this._aus(skip)
        return { statusCode: 200, statusMessage: 'Ausgeblendet', currentStep: undefined }
      }
      if (!this._sichtbar) await this._ein(skip, ziel)
      else if (ziel !== this._step) await this._zuSchritt(ziel, skip)
      this._step = ziel
      return { statusCode: 200, statusMessage: 'OK', currentStep: ziel }
    })
  }

  stopAction (params = {}) {
    return this._einreihen(async () => {
      await this._aus(!!params.skipAnimation)
      return { statusCode: 200, statusMessage: 'Ausgeblendet' }
    })
  }

  updateAction (params = {}) {
    return this._einreihen(async () => {
      const neu = this._normalisieren({ ...this._data, ...(params.data || {}) })
      const gleich = Object.keys(neu).every(k => neu[k] === this._data[k])
      this._data = neu
      if (!this._sichtbar) { this._textSetzen(); return { statusCode: 200, statusMessage: 'Aktualisiert' } }
      if (gleich) return { statusCode: 200, statusMessage: 'Unverändert' }
      if (!this._hatInhalt()) { await this._aus(!!params.skipAnimation); return { statusCode: 200, statusMessage: 'Leer, ausgeblendet' } }
      await this._wechseln(!!params.skipAnimation)
      return { statusCode: 200, statusMessage: 'Aktualisiert' }
    })
  }

  customAction (params = {}) {
    return Promise.resolve({ statusCode: 400, statusMessage: `Unbekannte customAction: ${params.id}` })
  }

  // ---------------- Hilfen ----------------

  _zuSchritt (ziel, skip) { return Promise.resolve() }

  /** Ring zeichnen und R einblenden – der gemeinsame Auftakt aller Grafiken. */
  _logoEin (skip) {
    this._ring.style.strokeDashoffset = `${RING_UMFANG}px`
    this._r.style.opacity = '0'
    return [
      this._anim(this._ring, [{ strokeDashoffset: `${RING_UMFANG}px` }, { strokeDashoffset: '0px' }],
        { duration: T_LOGO.ring, easing: 'linear' }, skip),
      this._anim(this._r, [{ opacity: 0 }, { opacity: 1 }],
        { duration: T_LOGO.rDauer, delay: T_LOGO.rVerzug, easing: 'linear' }, skip)
    ]
  }

  /** Alles zusammen ausblenden. */
  async _aus (skip) {
    if (!this._sichtbar) { this._step = undefined; return }
    await this._anim(this._gruppe, [{ opacity: 1 }, { opacity: 0 }],
      { duration: T_AUS, easing: 'ease-out' }, skip)
    this._gruppe.style.opacity = '0'
    this._sichtbar = false
    this._step = undefined
  }

  _anim (el, keyframes, optionen, skip) {
    const a = el.animate(keyframes, { fill: 'forwards', ...optionen, ...(skip ? { duration: 0, delay: 0 } : {}) })
    this._laufend.add(a)
    return a.finished.then(() => {
      try { a.commitStyles() } catch (e) { /* Element nicht mehr im DOM */ }
      a.cancel()
    }).catch(() => {}).finally(() => this._laufend.delete(a))
  }

  _alleAnimationenBeenden () {
    for (const a of [...this._laufend]) { try { a.finish() } catch (e) { /* bereits beendet */ } }
  }

  _einreihen (fn) {
    const p = this._warteschlange.then(fn, fn)
    this._warteschlange = p.catch(() => {})
    return p.catch(e => ({ statusCode: 500, statusMessage: String(e && e.message ? e.message : e) }))
  }

  /**
   * Text setzen, zu lange Texte schmaler, und die Grundlinie so legen, dass die Versalien
   * in der Box mittig stehen. Gibt die Breite inklusive Polster zurück.
   */
  _einpassen (text, groesse, polster, boxH, boxOben, maxBreite) {
    let s = groesse
    text.style.fontSize = `${s}px`
    let breite = text.getComputedTextLength() + 2 * polster
    while (maxBreite && breite > maxBreite && s > groesse * 0.6) {
      s -= 1
      text.style.fontSize = `${s}px`
      breite = text.getComputedTextLength() + 2 * polster
    }
    if (boxH) text.setAttribute('y', String(boxOben + (boxH + s * CAP) / 2))
    return Math.round(breite)
  }
}
