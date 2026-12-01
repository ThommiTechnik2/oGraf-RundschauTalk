/**
 * Rundschau Talk – Bauchbinde (Gast)
 * OGraf-Grafik nach EBU OGraf v1 (https://ograf.ebu.io/v1/specification/docs/Specification.html)
 *
 * Aufbau (Referenz: referenz/Bauchbinde 1.mov, Bild für Bild vermessen bei 1920x1080):
 *   (R)  [ MATTEA MEYER            ]   <- Zeile 1: weiss auf Blau, Versalien
 *        [ Co-Parteipräsidentin SP ]   <- Zeile 2: Grau auf Weiss (optional)
 *
 * Gemessene Geometrie (Bildpunkte bei 1920x1080):
 *   Boxen beginnen bei x = 274, Unterkante der untersten Box bei y = 992
 *   Namensbox 71 hoch, Versalhöhe 41, Grundlinie 923.5
 *   Funktionsbox 53 hoch, Versalhöhe 27, Grundlinie 979
 *   Ohne Zeile 2 steht der Balken bei 898..969 (aus der Moderations-Referenz übernommen)
 *
 * Schritte (stepCount 1): playAction blendet ein, ein weiterer playAction oder stopAction blendet aus.
 * updateAction tauscht den Text auch auf Sendung.
 *
 * Animation: Ring und R wie in gemeinsam.mjs, danach wischt der Balken von links auf –
 * mit konstanter Geschwindigkeit, die Dauer hängt also von der Textbreite ab.
 */
import { RundschauGrafik, logoSvg, FARBE, FONT_FAMILY, FONT_FALLBACK, T_LOGO, W, H }
  from './gemeinsam.mjs'

// Layout in Bildpunkten bei 1920x1080
const L = {
  unten: 992,              // Unterkante der untersten Box
  einzeiligOben: 898,      // Oberkante des Balkens, wenn es keine Funktionszeile gibt
  boxLinks: 274,
  nameH: 71,
  nameSize: 61,            // Versalhöhe 41
  namePolster: 22,
  funktionH: 53,
  funktionSize: 40.5,      // Versalhöhe 27
  funktionPolster: 20,
  maxBreite: 1500          // längere Texte werden schmaler gesetzt
}

const T = {
  wischVerzug: T_LOGO.ring + T_LOGO.nachRing,   // 360 ms
  // Bildpunkte je Millisekunde. Gemessen 1.97 (schmaler Balken) und 2.08 (Moderation, 1364 breit)
  // – beide gleichmässig, also der Mittelwert.
  wischTempo: 2.0,
  textAus: 100,            // updateAction auf Sendung
  boxDauer: 200,
  textEin: 140
}

export default class Bauchbinde extends RundschauGrafik {
  SCHRITTE = 1
  MODUL_URL = import.meta.url
  DEFAULTS = { zeile1: '', zeile2: '' }

  _css () {
    return `
      :host { display: block; position: relative; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
      svg { display: block; width: 100%; height: 100%; }
      text { font-family: "${FONT_FAMILY}", ${FONT_FALLBACK}; white-space: pre; }
      .name-text { font-weight: 700; font-size: ${L.nameSize}px; fill: ${FARBE.weiss}; }
      .funktion-text { font-weight: 400; font-size: ${L.funktionSize}px; fill: ${FARBE.grau}; }
    `
  }

  _svg () {
    return `
      <defs><clipPath id="wisch"><rect class="wisch" x="${L.boxLinks}" y="0" height="${H}" style="width:0px"/></clipPath></defs>
      <g class="gruppe" style="opacity:0">
        ${logoSvg()}
        <g clip-path="url(#wisch)">
          <rect class="name-box" x="${L.boxLinks}" fill="${FARBE.blau}" style="height:${L.nameH}px; width:0px"/>
          <text class="name-text" x="${L.boxLinks + L.namePolster}"></text>
          <rect class="funktion-box" x="${L.boxLinks}" fill="${FARBE.flaeche}" style="height:${L.funktionH}px; width:0px"/>
          <text class="funktion-text" x="${L.boxLinks + L.funktionPolster}"></text>
        </g>
      </g>`
  }

  _bezug (q) {
    this._wisch = q('.wisch')
    this._nameBox = q('.name-box')
    this._nameText = q('.name-text')
    this._funktionBox = q('.funktion-box')
    this._funktionText = q('.funktion-text')
  }

  _normalisieren (d) {
    return {
      // Die Namenszeile steht in der Referenz in Versalien, ß wird dabei zu SS
      zeile1: String(d.zeile1 ?? '').trim().toLocaleUpperCase('de-CH'),
      zeile2: String(d.zeile2 ?? '').trim()
    }
  }

  _hatInhalt () { return !!this._data.zeile1 }

  _textSetzen () {
    const d = this._data
    const mitFunktion = !!d.zeile2
    this._nameText.textContent = d.zeile1
    this._funktionText.textContent = d.zeile2
    this._funktionBox.style.display = mitFunktion ? '' : 'none'
    this._funktionText.style.display = mitFunktion ? '' : 'none'

    const nameOben = mitFunktion ? L.unten - L.funktionH - L.nameH : L.einzeiligOben
    const funktionOben = L.unten - L.funktionH
    this._funktionBox.style.y = `${funktionOben}px`

    const name = this._einpassen(this._nameText, L.nameSize, L.namePolster, L.nameH, nameOben, L.maxBreite)
    const funktion = mitFunktion
      ? this._einpassen(this._funktionText, L.funktionSize, L.funktionPolster, L.funktionH, funktionOben, L.maxBreite)
      : 0
    this._geo = { name, funktion, nameOben, breite: Math.max(name, funktion) }
    this._nameBox.style.width = `${name}px`
    this._nameBox.style.y = `${nameOben}px`
    this._funktionBox.style.width = `${funktion}px`
  }

  async _ein (skip) {
    this._textSetzen()
    this._gruppe.style.opacity = '1'
    this._wisch.style.width = '0px'
    this._sichtbar = true
    const wischDauer = Math.round(this._geo.breite / T.wischTempo)
    await Promise.all([
      ...this._logoEin(skip),
      this._anim(this._wisch, [{ width: '0px' }, { width: `${this._geo.breite}px` }],
        { duration: wischDauer, delay: T.wischVerzug, easing: 'linear' }, skip)
    ])
    // Danach den Wisch ganz öffnen, damit updateAction die Boxen frei breiter machen kann
    this._wisch.style.width = `${W}px`
  }

  // Auf Sendung neuer Text: Texte blenden aus, die Boxen passen ihre Breite an, neue Texte blenden ein
  async _wechseln (skip) {
    const vorher = this._geo
    await Promise.all([
      this._anim(this._nameText, [{ opacity: 1 }, { opacity: 0 }], { duration: T.textAus, easing: 'linear' }, skip),
      this._anim(this._funktionText, [{ opacity: 1 }, { opacity: 0 }], { duration: T.textAus, easing: 'linear' }, skip)
    ])
    this._textSetzen()
    const nachher = this._geo
    const weich = { duration: T.boxDauer, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }
    const laeufe = [
      this._anim(this._nameBox, [{ width: `${vorher.name}px`, y: `${vorher.nameOben}px` },
        { width: `${nachher.name}px`, y: `${nachher.nameOben}px` }], weich, skip),
      this._anim(this._nameText, [{ opacity: 0 }, { opacity: 1 }],
        { duration: T.textEin, delay: T.boxDauer, easing: 'linear' }, skip)
    ]
    if (nachher.funktion) {
      laeufe.push(
        this._anim(this._funktionBox, [{ width: `${vorher.funktion}px` }, { width: `${nachher.funktion}px` }], weich, skip),
        this._anim(this._funktionText, [{ opacity: 0 }, { opacity: 1 }],
          { duration: T.textEin, delay: T.boxDauer, easing: 'linear' }, skip))
    }
    await Promise.all(laeufe)
  }
}
