// Aerodromos: pistas con umbrales reales (OurAirports / OpenStreetMap) y frecuencias publicadas en OurAirports.
// Referencias de juego: NO usar para volar de verdad, consultar AIP / MADHEL vigentes.
// hangares: posicion relativa al centro del campo y rumbo de salida; 'grande' entra un jet de 16 m de envergadura.
export const AERODROMOS = {
  SADM: { id: 'SADM', nombre: 'Morón', largo: 'Aeródromo de Morón', oaci: 'SADM', elev: 95, torre: 'Torre Morón', tipo: 'torre', torreXZ: [566, -655], frec: { TWR: '118.50', GND: '121.80' },
    pistas: [{ a: '02', b: '20', A: [-34.68878, -58.64641], B: [-34.66858, -58.64060], ancho: 40, sup: 'asfalto', despB: 515, largo: 2280, luces: true, papi: true }],
    hangares: [{ x: 523, z: -525, rumbo: 282.6, n: 12 }, { x: 503, z: -645, rumbo: 192.7, n: 14, grande: true }], info: 'La cuna de la aviación argentina en Zona Oeste. Acá están muchas de las escuelas de vuelo del oeste.' },
  GEZ: { id: 'GEZ', nombre: 'General Rodríguez', largo: 'Aeródromo Gral. Rodríguez (I. D. Durana)', oaci: 'GEZ', elev: 91, torre: 'Rodríguez Tránsito', tipo: 'aviso', frec: { AFIS: '123.20' },
    pistas: [{ a: '17', b: '35', A: [-34.67475, -59.03845], B: [-34.68664, -59.03259], ancho: 30, sup: 'pasto', largo: 1330 }],
    hangares: [{ x: 116, z: -19, rumbo: 247.8, n: 4 }], info: 'Campo de aeroclubes y aviación experimental. Pista de pasto, sin torre: se vuela por aviso en frecuencia.' },
  SAEZ: { id: 'SAEZ', nombre: 'Ezeiza', largo: 'Aeropuerto Internacional Ministro Pistarini', oaci: 'SAEZ', elev: 67, torre: 'Torre Ezeiza', tipo: 'torre', torreXZ: [185, -835], frec: { TWR: '118.60', APP: '119.90', GND: '121.75', ATIS: '127.80' },
    pistas: [{ a: '11', b: '29', A: [-34.81905, -58.55344], B: [-34.82535, -58.51825], ancho: 60, sup: 'asfalto', luces: true, papi: true, aprox: true }, { a: '17', b: '35', A: [-34.80827, -58.53394], B: [-34.8352, -58.52459], ancho: 45, sup: 'asfalto', luces: true, papi: true, aprox: true }],
    hangares: [{ x: 134, z: -1050, rumbo: 270, n: 7, grande: true }], info: 'El aeropuerto internacional más grande del país. Pistas enormes: tu avión entra varias veces.' },
  SABE: { id: 'SABE', nombre: 'Aeroparque', largo: 'Aeroparque Jorge Newbery', oaci: 'SABE', elev: 18, torre: 'Torre Aeroparque', tipo: 'torre', torreXZ: [70, -300], frec: { TWR: '118.85', APP: '120.60', GND: '121.90', ATIS: '127.60' },
    pistas: [{ a: '13', b: '31', A: [-34.55227, -58.42829], B: [-34.56569, -58.40419], ancho: 60, sup: 'hormigon', luces: true, papi: true, aprox: true, despA: 330, despB: 330 }],
    hangares: [{ x: -228, z: -526, rumbo: 194, n: 5, grande: true }], info: 'Pegado al Río de la Plata y a la ciudad. La aproximación más linda de Buenos Aires.' },
  CHV: { id: 'CHV', nombre: 'Chivilcoy', largo: 'Aeródromo de Chivilcoy', oaci: 'CHV', elev: 173, torre: 'Chivilcoy Tránsito', tipo: 'aviso', frec: { AFIS: '123.50' },
    pistas: [{ a: '03', b: '21', A: [-34.96609, -60.03463], B: [-34.95863, -60.02885], ancho: 30, sup: 'pasto', largo: 940 }, { a: '10', b: '28', A: [-34.96304, -60.03957], B: [-34.96457, -60.02953], ancho: 30, sup: 'pasto', largo: 1020 }],
    hangares: [{ x: -268, z: -345, rumbo: 124, n: 2 }], info: 'A 125 km de Morón siguiendo la Ruta 5. Aeroclub de campo con pistas de pasto: el clásico triangular del alumno.' },
  CHS: { id: 'CHS', nombre: 'Chascomús', largo: 'Aeródromo de Chascomús', oaci: 'CHS', elev: 32, torre: 'Chascomús Tránsito', tipo: 'aviso', frec: { AFIS: '123.50' },
    pistas: [{ a: '02', b: '20', A: [-35.54803, -58.05396], B: [-35.5366, -58.05012], ancho: 23, sup: 'asfalto', largo: 1310 }],
    hangares: [{ x: 271.7, z: -342.5, rumbo: 196.6, n: 1, grande: true }], info: 'Al lado de la laguna, a 110 km por la Ruta 2. Pista asfaltada y paisaje de postal.' },
};
export const VORES = [
  { id: 'EZE', nombre: 'Ezeiza', f: '116.50', la: -34.8242, lo: -58.5353 }, { id: 'FDO', nombre: 'San Fernando', f: '114.40', la: -34.4514, lo: -58.5842 }, { id: 'PAL', nombre: 'El Palomar', f: '115.20', la: -34.6128, lo: -58.6139 },
  { id: 'ENO', nombre: 'Mariano Moreno', f: '112.90', la: -34.5628, lo: -58.7906 }, { id: 'PTA', nombre: 'La Plata', f: '113.70', la: -34.9758, lo: -57.8983 }, { id: 'GBE', nombre: 'Gral. Belgrano', f: '115.60', la: -35.7511, lo: -58.4639 }, { id: 'SNT', nombre: 'San A. de Areco', f: '117.70', la: -34.2194, lo: -59.4356 },
];
