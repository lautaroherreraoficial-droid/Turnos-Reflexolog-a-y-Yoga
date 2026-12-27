// Climas y horarios para elegir en el plan de vuelo.
export const CLIMAS = {
  calmo: { n: 'Calmo', d: 'Mañana quieta, ideal para el primer vuelo', atm: { kt: 4, dir: 10, racha: .04, dT: 3, qnh: 1018, humedad: .45, termicas: 0 }, cob: .16, base: 1500, tope: 2300, vis: 70000, cub: 0 },
  cumulos: { n: 'Cúmulos de verano', d: 'Algodones a 1200 m y térmicas que sacuden un poco', atm: { kt: 9, dir: 350, racha: .16, dT: 10, qnh: 1012, humedad: .5, termicas: .7 }, cob: .42, base: 1200, tope: 2500, vis: 55000, cub: 0 },
  viento: { n: 'Viento del sudoeste', d: 'Pampero suave: ráfagas y algo de viento cruzado', atm: { kt: 16, dir: 235, racha: .42, dT: 0, qnh: 1021, humedad: .35, termicas: .3 }, cob: .30, base: 1400, tope: 2400, vis: 85000, cub: 0 },
  cubierto: { n: 'Cubierto', d: 'Techo gris a 1000 m, luz pareja y aire estable', atm: { kt: 8, dir: 130, racha: .10, dT: 0, qnh: 1009, humedad: .75, termicas: 0 }, cob: .80, base: 1050, tope: 2100, vis: 26000, cub: .72 },
  bruma: { n: 'Bruma', d: 'Poca visibilidad: navegación a reloj y brújula. Riesgo de hielo en el carburador', atm: { kt: 3, dir: 60, racha: .02, dT: -2, qnh: 1023, humedad: .92, termicas: 0 }, cob: .22, base: 1700, tope: 2300, vis: 11000, cub: .18 },
};
export const HORAS = [[6.35, 'Amanecer'], [9.5, 'Mañana'], [13, 'Mediodía'], [17.3, 'Tarde'], [19.45, 'Atardecer'], [22, 'Noche']];
export const OPC = { calidad: 'auto', vol: .8, voz: .9, hablar: true, nivel: 'escuela', instructor: true, guia: true, invY: false, sens: 1, ejeGas: '-1', ejeTimon: '-1', invGas: false, din: true };
const K = 'pampavfr.';
export const guardar = (k, v) => { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
export const leer = (k, d) => { try { const v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch { return d; } };
