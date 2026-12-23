import { normalizar, type Sugerencia } from '../../utils/sugerencias';
import type { TipoEquipo } from './types';

type ModelosPorMarca = Readonly<Record<string, readonly string[]>>;

/**
 * Marcas y modelos que se sugieren al cargar un equipo. Son ayudas, nunca un límite: siempre se puede escribir otro.
 * Las marcas van de la más habitual a la menos; los modelos, del más nuevo al más viejo dentro de cada familia.
 * Una marca sin modelos se sugiere igual. Notebooks, PC, monitores y TV no llevan modelos: son miles de códigos.
 */
export const CATALOGO: Readonly<Record<Exclude<TipoEquipo, 'OTRO'>, ModelosPorMarca>> = {
  CELULAR: {
    Samsung: [
      'Galaxy A57', 'Galaxy A56', 'Galaxy A55', 'Galaxy A54', 'Galaxy A53', 'Galaxy A52s', 'Galaxy A52', 'Galaxy A51', 'Galaxy A50',
      'Galaxy A37', 'Galaxy A36', 'Galaxy A35', 'Galaxy A34', 'Galaxy A33', 'Galaxy A32', 'Galaxy A31', 'Galaxy A30s', 'Galaxy A30',
      'Galaxy A27', 'Galaxy A26', 'Galaxy A25', 'Galaxy A24', 'Galaxy A23', 'Galaxy A22', 'Galaxy A21s', 'Galaxy A20s', 'Galaxy A20',
      'Galaxy A17', 'Galaxy A16', 'Galaxy A15', 'Galaxy A14', 'Galaxy A13', 'Galaxy A12', 'Galaxy A11', 'Galaxy A10s', 'Galaxy A10',
      'Galaxy A08', 'Galaxy A07', 'Galaxy A06', 'Galaxy A05s', 'Galaxy A05', 'Galaxy A04s', 'Galaxy A04e', 'Galaxy A04',
      'Galaxy A03s', 'Galaxy A03 Core', 'Galaxy A03', 'Galaxy A02s', 'Galaxy A02', 'Galaxy A01 Core', 'Galaxy A01',
      'Galaxy A73', 'Galaxy A72', 'Galaxy A71', 'Galaxy A70', 'Galaxy A80', 'Galaxy A42', 'Galaxy A41', 'Galaxy A40',
      'Galaxy A9 (2018)', 'Galaxy A8+ (2018)', 'Galaxy A8 (2018)', 'Galaxy A7 (2018)', 'Galaxy A6+', 'Galaxy A6',
      'Galaxy A7 (2017)', 'Galaxy A5 (2017)', 'Galaxy A3 (2017)',
      'Galaxy S26 Ultra', 'Galaxy S26+', 'Galaxy S26',
      'Galaxy S25 Ultra', 'Galaxy S25 Edge', 'Galaxy S25+', 'Galaxy S25', 'Galaxy S25 FE',
      'Galaxy S24 Ultra', 'Galaxy S24+', 'Galaxy S24', 'Galaxy S24 FE',
      'Galaxy S23 Ultra', 'Galaxy S23+', 'Galaxy S23', 'Galaxy S23 FE',
      'Galaxy S22 Ultra', 'Galaxy S22+', 'Galaxy S22',
      'Galaxy S21 Ultra', 'Galaxy S21+', 'Galaxy S21', 'Galaxy S21 FE',
      'Galaxy S20 Ultra', 'Galaxy S20+', 'Galaxy S20', 'Galaxy S20 FE',
      'Galaxy S10+', 'Galaxy S10', 'Galaxy S10e', 'Galaxy S9+', 'Galaxy S9', 'Galaxy S8+', 'Galaxy S8', 'Galaxy S7 Edge', 'Galaxy S7',
      'Galaxy S6 Edge', 'Galaxy S6',
      'Galaxy Z Fold8 Ultra', 'Galaxy Z Fold8', 'Galaxy Z Fold7', 'Galaxy Z Fold6', 'Galaxy Z Fold5', 'Galaxy Z Fold4', 'Galaxy Z Fold3',
      'Galaxy Z Flip8', 'Galaxy Z Flip7', 'Galaxy Z Flip6', 'Galaxy Z Flip5', 'Galaxy Z Flip4', 'Galaxy Z Flip3',
      'Galaxy Note 20 Ultra', 'Galaxy Note 20', 'Galaxy Note 10+', 'Galaxy Note 10', 'Galaxy Note 10 Lite', 'Galaxy Note 9', 'Galaxy Note 8',
      'Galaxy M56', 'Galaxy M36', 'Galaxy M17', 'Galaxy M16', 'Galaxy M06', 'Galaxy M15', 'Galaxy M05',
      'Galaxy M55', 'Galaxy M54', 'Galaxy M53', 'Galaxy M52', 'Galaxy M51', 'Galaxy M35', 'Galaxy M34', 'Galaxy M33', 'Galaxy M32',
      'Galaxy M31', 'Galaxy M30s', 'Galaxy M23', 'Galaxy M14', 'Galaxy M13', 'Galaxy M12', 'Galaxy M11', 'Galaxy M10',
      'Galaxy J8', 'Galaxy J7 Pro', 'Galaxy J7 Prime', 'Galaxy J7 Neo', 'Galaxy J7 Duo', 'Galaxy J7 (2016)', 'Galaxy J7', 'Galaxy J6+', 'Galaxy J6', 'Galaxy J5 Prime',
      'Galaxy J5 Pro', 'Galaxy J5 (2016)', 'Galaxy J5', 'Galaxy J4+', 'Galaxy J4', 'Galaxy J3 (2016)', 'Galaxy J3', 'Galaxy J2 Prime', 'Galaxy J2 Pro', 'Galaxy J2 Core', 'Galaxy J2',
      'Galaxy J1 (2016)', 'Galaxy J1 Ace', 'Galaxy J1', 'Galaxy Grand Prime', 'Galaxy Core Prime',
    ],
    Motorola: [
      'Moto G77', 'Moto G67', 'Moto G47', 'Moto G17 Power', 'Moto G17', 'Moto G06 Power', 'Moto G06',
      'Moto G67 Power', 'Moto G57 Power', 'Moto G57', 'Moto G96', 'Moto G86 Power', 'Moto G86', 'Moto G56', 'Moto G15', 'Moto G05',
      'Moto G85', 'Moto G75', 'Moto G55', 'Moto G45', 'Moto G35', 'Moto G24 Power', 'Moto G24', 'Moto G04s', 'Moto G04',
      'Moto G84', 'Moto G54', 'Moto G34', 'Moto G14', 'Moto G73', 'Moto G53', 'Moto G23', 'Moto G13',
      'Moto G82', 'Moto G72', 'Moto G62', 'Moto G52', 'Moto G42', 'Moto G32', 'Moto G22',
      'Moto G200', 'Moto G100', 'Moto G71', 'Moto G60s', 'Moto G60', 'Moto G51', 'Moto G50', 'Moto G41', 'Moto G31', 'Moto G30',
      'Moto G20', 'Moto G10', 'Moto G9 Plus', 'Moto G9 Power', 'Moto G9 Play',
      'Moto G8 Plus', 'Moto G8 Power Lite', 'Moto G8 Power', 'Moto G8 Play', 'Moto G8',
      'Moto G7 Plus', 'Moto G7 Power', 'Moto G7 Play', 'Moto G7', 'Moto G6 Plus', 'Moto G6 Play', 'Moto G6',
      'Moto G5s Plus', 'Moto G5s', 'Moto G5 Plus', 'Moto G5',
      'Moto E15', 'Moto E14', 'Moto E13', 'Moto E32', 'Moto E22', 'Moto E40', 'Moto E30', 'Moto E20', 'Moto E7 Plus', 'Moto E7',
      'Moto E6s', 'Moto E6 Plus', 'Moto E6 Play', 'Moto E5 Plus', 'Moto E5 Play', 'Moto E5', 'Moto E4 Plus', 'Moto E4',
      'Edge 70 Pro', 'Edge 70 Fusion', 'Edge 70', 'Edge 60 Pro', 'Edge 60 Fusion', 'Edge 60 Neo', 'Edge 60',
      'Edge 50 Ultra', 'Edge 50 Pro', 'Edge 50 Fusion', 'Edge 50 Neo', 'Edge 50',
      'Edge 40 Pro', 'Edge 40 Neo', 'Edge 40', 'Edge 30 Ultra', 'Edge 30 Pro', 'Edge 30 Fusion', 'Edge 30 Neo', 'Edge 30',
      'Edge 20 Pro', 'Edge 20 Lite', 'Edge 20',
      'Razr Fold', 'Razr 70 Ultra', 'Razr 70', 'Razr 60 Ultra', 'Razr 60', 'Razr 50 Ultra', 'Razr 50', 'Razr 40 Ultra', 'Razr 40',
      'One Fusion+', 'One Fusion', 'One Hyper', 'One Macro', 'One Zoom', 'One Action', 'One Vision', 'One',
    ],
    Apple: [
      'iPhone 18 Pro Max', 'iPhone 18 Pro', 'iPhone Duo',
      'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone Air', 'iPhone 17', 'iPhone 17e',
      'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 16e',
      'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15 Plus', 'iPhone 15',
      'iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14',
      'iPhone 13 Pro Max', 'iPhone 13 Pro', 'iPhone 13', 'iPhone 13 mini',
      'iPhone 12 Pro Max', 'iPhone 12 Pro', 'iPhone 12', 'iPhone 12 mini',
      'iPhone 11 Pro Max', 'iPhone 11 Pro', 'iPhone 11',
      'iPhone SE (2022)', 'iPhone SE (2020)', 'iPhone XS Max', 'iPhone XS', 'iPhone XR', 'iPhone X',
      'iPhone 8 Plus', 'iPhone 8', 'iPhone 7 Plus', 'iPhone 7', 'iPhone 6s Plus', 'iPhone 6s', 'iPhone 6 Plus', 'iPhone 6',
      'iPhone SE (2016)', 'iPhone 5s',
    ],
    Xiaomi: [
      'Redmi Note 15 Pro+', 'Redmi Note 15 Pro', 'Redmi Note 15', 'Redmi Note 14 Pro+', 'Redmi Note 14 Pro', 'Redmi Note 14S', 'Redmi Note 14',
      'Redmi Note 13 Pro+', 'Redmi Note 13 Pro', 'Redmi Note 13', 'Redmi Note 12 Pro', 'Redmi Note 12S', 'Redmi Note 12',
      'Redmi Note 11 Pro', 'Redmi Note 11S', 'Redmi Note 11', 'Redmi Note 10 Pro', 'Redmi Note 10S', 'Redmi Note 10',
      'Redmi Note 9 Pro', 'Redmi Note 9S', 'Redmi Note 9', 'Redmi Note 8 Pro', 'Redmi Note 8', 'Redmi Note 7',
      'Redmi 15C', 'Redmi 15', 'Redmi 14C', 'Redmi 13C', 'Redmi 13', 'Redmi 12C', 'Redmi 12', 'Redmi 10C', 'Redmi 10A', 'Redmi 10',
      'Redmi 9T', 'Redmi 9C', 'Redmi 9A', 'Redmi 9', 'Redmi 8A', 'Redmi 8', 'Redmi 7A', 'Redmi 7',
      'Redmi A5', 'Redmi A3', 'Redmi A2', 'Redmi A1',
      'Poco X8 Pro Max', 'Poco X8 Pro', 'Poco X7 Pro', 'Poco X7', 'Poco X6 Pro', 'Poco X6', 'Poco X5 Pro', 'Poco X5', 'Poco X4 Pro',
      'Poco X3 Pro', 'Poco X3 NFC', 'Poco F7 Ultra', 'Poco F7 Pro', 'Poco F7', 'Poco F6 Pro', 'Poco F6', 'Poco F5 Pro', 'Poco F5',
      'Poco F4', 'Poco F3', 'Poco M7 Pro', 'Poco M6 Pro', 'Poco M5s', 'Poco M5', 'Poco M4 Pro', 'Poco M3', 'Poco C75', 'Poco C65',
      'Xiaomi 15 Ultra', 'Xiaomi 15', 'Xiaomi 15T Pro', 'Xiaomi 15T', 'Xiaomi 14 Ultra', 'Xiaomi 14', 'Xiaomi 14T Pro', 'Xiaomi 14T',
      'Xiaomi 13 Pro', 'Xiaomi 13', 'Xiaomi 13 Lite', 'Xiaomi 13T Pro', 'Xiaomi 13T', 'Xiaomi 12 Pro', 'Xiaomi 12', 'Xiaomi 12T Pro',
      'Xiaomi 12T', 'Xiaomi 12 Lite', 'Xiaomi 11T Pro', 'Xiaomi 11T', 'Mi 11', 'Mi 11 Lite', 'Mi 10T Pro', 'Mi 10T', 'Mi 9T', 'Mi A3', 'Mi A2',
    ],
    TCL: ['505', '501', '50 SE', '40 SE', '40 NXTpaper', '408', '405', '403', '30 SE', '30+', '30', '20 SE', '20Y', '20E', '20L'],
    ZTE: ['Blade A54', 'Blade A53', 'Blade A35', 'Blade A34', 'Blade A73', 'Blade A72', 'Blade A52', 'Blade A51', 'Blade A31'],
    Nokia: [],
    LG: [
      'K62', 'K61', 'K52', 'K51S', 'K50', 'K42', 'K41S', 'K40S', 'K40', 'K22', 'K12+', 'K10', 'K9', 'K8',
      'Velvet', 'G8', 'G7', 'G6', 'G5', 'Q7', 'Q6',
    ],
    Huawei: [
      'P40 Pro', 'P40', 'P40 Lite', 'P30 Pro', 'P30', 'P30 Lite', 'P20 Pro', 'P20', 'P20 Lite', 'P10', 'P10 Lite', 'P9 Lite',
      'Mate 20 Pro', 'Mate 20', 'Mate 20 Lite', 'Nova 5T', 'Y9s', 'Y9 Prime (2019)', 'Y9 (2019)', 'Y7 (2019)', 'Y6 (2019)', 'Y5 (2019)',
    ],
    Honor: ['X9c', 'X8c', 'X7c', 'X6b', 'X9b', 'X8b', 'X7b', '200 Pro', '200', '200 Lite', '90', '90 Lite', 'Magic6 Lite'],
    Infinix: [],
    Tecno: [],
    Realme: [],
    Oppo: [],
    Google: [
      'Pixel 10 Pro XL', 'Pixel 10 Pro', 'Pixel 10', 'Pixel 9 Pro XL', 'Pixel 9 Pro', 'Pixel 9', 'Pixel 9a',
      'Pixel 8 Pro', 'Pixel 8', 'Pixel 8a', 'Pixel 7 Pro', 'Pixel 7', 'Pixel 7a', 'Pixel 6 Pro', 'Pixel 6', 'Pixel 6a',
    ],
    Alcatel: [],
    Noblex: [],
    Philco: [],
    BGH: [],
    Sony: [],
  },
  TABLET: {
    Samsung: [
      'Galaxy Tab S12', 'Galaxy Tab S11 Ultra', 'Galaxy Tab S11', 'Galaxy Tab S10 Ultra', 'Galaxy Tab S10+', 'Galaxy Tab S10 FE+',
      'Galaxy Tab S10 FE', 'Galaxy Tab S10 Lite', 'Galaxy Tab S9 Ultra', 'Galaxy Tab S9+', 'Galaxy Tab S9', 'Galaxy Tab S9 FE+', 'Galaxy Tab S9 FE',
      'Galaxy Tab S8 Ultra', 'Galaxy Tab S8+', 'Galaxy Tab S8', 'Galaxy Tab S7+', 'Galaxy Tab S7', 'Galaxy Tab S7 FE',
      'Galaxy Tab S6 Lite', 'Galaxy Tab S6',
      'Galaxy Tab A11+', 'Galaxy Tab A11', 'Galaxy Tab A9+', 'Galaxy Tab A9', 'Galaxy Tab A8', 'Galaxy Tab A7 Lite', 'Galaxy Tab A7',
      'Galaxy Tab A 10.1 (2019)', 'Galaxy Tab A 8.0 (2019)', 'Galaxy Tab E',
    ],
    Apple: [
      'iPad Pro 13" (M5)', 'iPad Pro 11" (M5)', 'iPad Pro 13" (M4)', 'iPad Pro 11" (M4)',
      'iPad Pro 12.9"', 'iPad Pro 11"', 'iPad Pro 10.5"', 'iPad Pro 9.7"',
      'iPad Air 13" (M4)', 'iPad Air 11" (M4)', 'iPad Air 13" (M3)', 'iPad Air 11" (M3)', 'iPad Air 13" (M2)', 'iPad Air 11" (M2)',
      'iPad Air 5', 'iPad Air 4', 'iPad Air 3', 'iPad Air 2', 'iPad Air',
      'iPad (A16)', 'iPad 10', 'iPad 9', 'iPad 8', 'iPad 7', 'iPad 6', 'iPad 5', 'iPad 4', 'iPad 3', 'iPad 2',
      'iPad mini (A17 Pro)', 'iPad mini 6', 'iPad mini 5', 'iPad mini 4', 'iPad mini 3', 'iPad mini 2', 'iPad mini',
    ],
    Lenovo: ['Tab P12', 'Tab P11 Pro', 'Tab P11', 'Tab M11', 'Tab M10 Plus', 'Tab M10', 'Tab M9', 'Tab M8', 'Tab M7'],
    Xiaomi: ['Pad 7 Pro', 'Pad 7', 'Pad 6', 'Pad 5', 'Redmi Pad 2', 'Redmi Pad Pro', 'Redmi Pad SE', 'Redmi Pad'],
    Motorola: ['Moto Pad 60 Pro', 'Moto Tab G70'],
    Huawei: ['MatePad 11', 'MatePad SE', 'MatePad T10s', 'MatePad T10', 'MediaPad T5', 'MediaPad T3'],
    TCL: [],
    Amazon: ['Fire Max 11', 'Fire HD 10', 'Fire HD 8', 'Fire 7'],
    Alcatel: [],
    Noblex: [],
    Exo: [],
    'Positivo BGH': [],
    Philco: [],
    PCBox: [],
    'X-View': [],
  },
  NOTEBOOK: {
    Lenovo: [], HP: [], Dell: [], Asus: [], Acer: [], Apple: [], Samsung: [], Exo: [], Bangho: [], 'Positivo BGH': [], Noblex: [],
    MSI: [], Gigabyte: [], Toshiba: [], Sony: [], Huawei: [], LG: [], Microsoft: [], Compaq: [], Gateway: [], CX: [], PCBox: [],
    'Ken Brown': [],
  },
  CONSOLA: {
    Sony: [
      'PlayStation 5 Pro', 'PlayStation 5 Slim', 'PlayStation 5', 'PlayStation 4 Pro', 'PlayStation 4 Slim', 'PlayStation 4',
      'PlayStation 3 Super Slim', 'PlayStation 3 Slim', 'PlayStation 3', 'PlayStation 2 Slim', 'PlayStation 2', 'PlayStation One',
      'PlayStation Portal', 'PS Vita', 'PSP',
    ],
    Microsoft: [
      'Xbox Series X', 'Xbox Series S', 'Xbox One X', 'Xbox One S', 'Xbox One', 'Xbox 360 E', 'Xbox 360 S', 'Xbox 360', 'Xbox',
    ],
    Nintendo: [
      'Switch 2', 'Switch OLED', 'Switch Lite', 'Switch', 'Wii U', 'Wii', 'New 3DS XL', 'New 3DS', '3DS XL', '3DS', 'New 2DS XL', '2DS',
      'DSi XL', 'DSi', 'DS Lite', 'DS', 'GameCube', 'Nintendo 64', 'Super Nintendo', 'NES', 'Game Boy Advance SP', 'Game Boy Advance',
      'Game Boy Color', 'Game Boy',
    ],
    Valve: ['Steam Deck OLED', 'Steam Deck'],
    Asus: ['ROG Xbox Ally X', 'ROG Xbox Ally', 'ROG Ally X', 'ROG Ally'],
    Lenovo: ['Legion Go S', 'Legion Go'],
    Sega: ['Dreamcast', 'Saturn', 'Genesis', 'Master System', 'Game Gear'],
  },
  JOYSTICK: {
    Sony: ['DualSense Edge', 'DualSense', 'DualShock 4', 'DualShock 3', 'DualShock 2'],
    Microsoft: ['Xbox Elite Series 2', 'Xbox Series', 'Xbox One', 'Xbox 360'],
    Nintendo: ['Joy-Con 2', 'Joy-Con', 'Pro Controller de Switch 2', 'Pro Controller', 'Wii Remote', 'Nunchuk'],
    Logitech: ['F710', 'F510', 'F310', 'G923', 'G920', 'G29', 'G27'],
    Redragon: [],
    '8BitDo': ['Ultimate', 'Pro 2', 'SN30 Pro', 'Lite'],
    Thrustmaster: ['T300', 'T248', 'T150', 'T128'],
    Noga: [],
    Genius: [],
    'Level Up': [],
  },
  PC_ESCRITORIO: {
    Armada: [], HP: [], Dell: [], Lenovo: [], Exo: [], Bangho: [], Apple: [], Asus: [], Acer: [], MSI: [], Gigabyte: [], CX: [], PCBox: [],
    'Positivo BGH': [], Compaq: [],
  },
  MONITOR: {
    Samsung: [], LG: [], Philips: [], AOC: [], ViewSonic: [], BenQ: [], Dell: [], HP: [], Lenovo: [], Acer: [], Asus: [], MSI: [],
    Gigabyte: [], Noblex: [], Apple: [],
  },
  TV: {
    Samsung: [], LG: [], Noblex: [], Philips: [], TCL: [], BGH: [], Hisense: [], Philco: [], RCA: [], Sony: [], Hitachi: [], Panasonic: [],
    JVC: [], Sanyo: [], Admiral: [], 'Ken Brown': [], Telefunken: [], 'Top House': [], Xiaomi: [], Motorola: [], Skyworth: [], Kanji: [],
    Enova: [], Daewoo: [], Sharp: [], Toshiba: [], AOC: [], Grundig: [],
  },
};

/** Nombres con los que se conoce a una marca aunque no sean la marca. */
const OTROS_NOMBRES: Readonly<Record<string, readonly string[]>> = {
  Apple: ['iPhone', 'iPad', 'MacBook', 'iMac'],
  Xiaomi: ['Redmi', 'Poco'],
  Sony: ['PlayStation', 'PS5', 'PS4', 'PS3'],
  Microsoft: ['Xbox', 'Surface'],
  Nintendo: ['Switch', 'Wii'],
  Valve: ['Steam Deck'],
  Google: ['Pixel'],
};

const listasDe = (tipo: TipoEquipo): ModelosPorMarca[] => (tipo === 'OTRO' ? Object.values(CATALOGO) : [CATALOGO[tipo]]);

const sinRepetir = (nombres: string[]) => [...new Set(nombres)];

/** Marcas habituales del tipo; sin clasificar, las de todos los tipos. */
export const marcasSugeridas = (tipo: TipoEquipo): Sugerencia[] =>
  sinRepetir(listasDe(tipo).flatMap((lista) => Object.keys(lista)))
    .map((label) => ({ label, buscar: OTROS_NOMBRES[label] }));

/** Modelos habituales de la marca, esté escrita como esté. Vacío si no hay lista para ella. */
export const modelosSugeridos = (tipo: TipoEquipo, marca: string): Sugerencia[] => {
  const buscada = normalizar(marca);
  if (!buscada) return [];
  return sinRepetir(listasDe(tipo).flatMap((lista) =>
    Object.entries(lista).filter(([nombre]) => normalizar(nombre) === buscada).flatMap(([, modelos]) => modelos)))
    .map((label) => (label.startsWith('PlayStation ')
      ? { label, buscar: [label.replace('PlayStation ', 'PS')] }
      : { label }));
};
