// Cabina del Citation CJ3+: la misma suite de pantallas, con dos llaves de motor, dos arranques, dos palancas, aerofreno y volantes de columna.
import { paso } from './malla.js'; import { CabinaJet } from './cabinajet.js'; import { RAD } from '../fisica/util.js';
export class CabinaCJ3 extends CabinaJet {
  mandoMotor(m, rot, parte, hit, zp) {
    rot('MOTORES', -.592, .172, .0072); for (const [sg, n, t] of [[-1, 'I', 'IZQ'], [1, 'D', 'DER']]) {
      const x = -.592 + sg * .030; rot(t, x, .150, .0070); m.estilo(0x0d0e0f, 2, .5); m.caja(x, .112, zp + .004, .024, .050, .006, .003); rot('RUN', x, .142, .0052, { col: '#7be59a' }); rot('OFF', x, .081, .0052);
      parte('mot' + n, x, .112, zp + .008, q => { q.estilo(0xb9bcc0, 2, .28, .95); q.tubo([0, 0, -.004], [0, 0, .020], .0042, .0036, 12); q.esfera(0, 0, .021, .0050, 1, 1, 1, 12); }); hit('mot' + n, x, .112, zp + .014, .034, .056, .04, `Llave del motor ${sg < 0 ? 'izquierdo' : 'derecho'}: OFF / RUN`);
      m.estilo(0x8d9196, 2, .3, .9); m.dentro(x, .045, zp); m.torno([[.0125, .006], [.0150, .006], [.0165, .002], [.0165, 0]], 26, true); m.fuera(); parte('arr' + n, x, .045, zp + .004, q => { q.estilo(0x111214, 2, .35); q.torno([[.001, .006], [.0110, .006], [.0122, .004], [.0122, 0]], 26, true); }); rot('START', x, .045, .0060, { z: zp + .0108, base: 0x111214 }); hit('arr' + n, x, .045, zp + .012, .036, .040, .03, `Arranque del motor ${sg < 0 ? 'izquierdo' : 'derecho'}`);
    } rot('ARRANQUE', -.592, .018, .0060); rot('PRIMERO UNO,|DESPUÉS EL OTRO', -.592, -.016, .0050);
  }
  // columna que sale del piso con volante en U
  comandos(m, parte, zp, yp) {
    const yg = (n, sg) => { const g = parte(n, sg * .36, yp + .05, zp + .16, q => { q.estilo(0x1b1c1e, 3, .6); q.tubo([0, -.03, 0], [0, .33, .075], .026, .021, 16); q.torno([[.001, .02], [.05, .02], [.05, -.02]], 20, true); }), r = parte(n + 'R', 0, .345, .085, q => { q.estilo(0x17181a, 3, .55); q.caja(0, 0, .012, .085, .055, .045, .014); q.cano([[-.03, .0, .015], [-.095, -.012, .018], [-.135, .02, .022], [-.140, .095, .030]], .0145, 12, 26); q.cano([[.03, .0, .015], [.095, -.012, .018], [.135, .02, .022], [.140, .095, .030]], .0145, 12, 26); for (const k of [-1, 1]) { q.esfera(k * .140, .100, .031, .0165, 1, .9, 1, 12); } q.estilo(0xb3261a, 2, .4); q.tubo([-.140, .078, .040], [-.141, .078, .050], .0052, .0052, 12); q.estilo(0xd9dadb, 2, .4); q.caja(0, 0, .0355, .050, .020, .002, .001); }, g); this[n] = { g, r }; }; yg('yugoI', -1); yg('yugoD', 1);
  }
  moverComandos(a, sg) { for (const y of [this.yugoI, this.yugoD]) { sg(y.g.rotation, 'x', a.ctl.ele * .20 - .02); sg(y.r.rotation, 'z', -a.ctl.ail * 62 * RAD); y.g.visible = !this.sinYugo; } }
  moverMotor(a, sg) { const p = this.p, s = a.sw, zp = this.zp; for (const n of ['I', 'D']) { sg(p['mot' + n].rotation, 'x', s['mot' + n] ? -.45 : .45); const q = a.motor[n]; p['arr' + n].position.z = zp + .004 - (q.arrancando ? .0025 : 0); } sg(p.aerofreno.rotation, 'x', s.aerofreno ? .55 : -.35); }
  interior(m, rot, parte, hit, T, L, zp, f, F) {
    super.interior(m, rot, parte, hit, T, L, zp, f, F); const yp = L.piso;
    // palanquita del aerofreno, atras de las de potencia
    const z = zp + .270, y = -.262 - (z - zp) * .17; m.estilo(0x101112, 2, .6); m.caja(-.038, y + .001, z, .030, .004, .036, .002, .168); parte('aerofreno', -.038, y, z, q => { q.estilo(0xb9bcc0, 2, .3, .9); q.tubo([0, 0, 0], [0, .030, 0], .0035, .0035, 10); q.estilo(0xe2e0d6, 2, .42); q.caja(0, .034, 0, .024, .010, .012, .004); }); hit('aerofreno', -.038, y + .02, z, .045, .045, .045, 'Aerofreno (B en el aire)');
    // mampara con el paso a la cabina de pasajeros, alfombra y la primera fila
    const zb = F.fondo - .015; m.espejo(m => { m.estilo(T.lat2, 3, .55); m.sup([0, 1], paso(yp, .80, 14), (s, y) => [.30 + s * .6, y, zb], true); m.estilo(0x8d9196, 2, .3, .8); m.caja(.302, .10, zb - .006, .012, 1.4, .02, .004); });
  }
}
