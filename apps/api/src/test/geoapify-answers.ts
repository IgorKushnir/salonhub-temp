/** Recorded answers of Geoapify, without the fields that are not used. */

/** `Хрещатик 22` in Kyiv. */
export const KYIV = [
  {
    result_type: 'building',
    street: 'вулиця Хрещатик',
    housenumber: '22',
    city: 'Київ',
    state: 'Київська область',
    lon: 30.5230925,
    lat: 50.4498465,
  },
  {
    result_type: 'amenity',
    street: 'вулиця Хрещатик',
    housenumber: '19-А',
    city: 'Київ',
    lon: 30.5229456,
    lat: 50.4471871,
  },
  {
    result_type: 'amenity',
    city: 'Київ',
    lon: 30.5216829,
    lat: 50.4464528,
  },
  {
    result_type: 'suburb',
    city: 'Київ',
    lon: 30.5371642,
    lat: 50.3468845,
  },
];

/** `Героїв Кр` in Brovary. */
export const BROVARY = [
  {
    result_type: 'city',
    city: 'Бровари',
    municipality: 'Броварська міська громада',
    state: 'Київська область',
    lon: 30.7900482,
    lat: 50.5111168,
  },
  {
    result_type: 'street',
    street: 'вул. Героїв Крут',
    city: 'Бровари',
    municipality: 'Броварська міська громада',
    state: 'Київська область',
    lon: 30.7621759,
    lat: 50.4895231,
  },
  {
    result_type: 'street',
    street: 'вулиця Героїв Крут',
    city: 'Бровари',
    municipality: 'Броварська міська громада',
    state: 'Київська область',
    lon: 30.7610888,
    lat: 50.4846138,
  },
];

/** `Шевченка 20` in Ternopil: only villages near it. */
export const TERNOPIL = [
  {
    result_type: 'building',
    street: 'вулиця Шевченка',
    housenumber: '20',
    city: 'Біла',
    municipality: 'Білецька сільська громада',
    state: 'Тернопільська область',
    lon: 25.5756431,
    lat: 49.5877175,
  },
  {
    result_type: 'building',
    street: 'вулиця Шевченка',
    housenumber: '20-Б',
    city: 'Великі Гаї',
    municipality: 'Великогаївська сільська громада',
    state: 'Тернопільська область',
    lon: 25.6620213,
    lat: 49.5223612,
  },
  {
    result_type: 'building',
    street: 'вулиця Шевченка',
    housenumber: '12',
    city: 'Петриків',
    municipality: 'Великоберезовицька селищна громада',
    state: 'Тернопільська область',
    lon: 25.5778353,
    lat: 49.5316487,
  },
];

/** `Центральна 1` in Слобожанське, which exists in two regions. */
export const SLOBOZHANSKE = [
  {
    result_type: 'building',
    street: 'вулиця Центральна',
    housenumber: '1',
    city: 'Слобожанське',
    municipality: 'Слобожанська селищна громада',
    state: 'Дніпропетровська область',
    lon: 35.0472937,
    lat: 48.5523436,
  },
  {
    result_type: 'building',
    street: 'Центральна вулиця',
    housenumber: '1',
    city: 'Слобожанське',
    municipality: 'Старовірівська сільська громада',
    state: 'Харківська область',
    lon: 35.6832005,
    lat: 49.595754,
  },
];
