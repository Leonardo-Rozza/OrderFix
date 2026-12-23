import { normalizar, type Sugerencia } from '../../utils/sugerencias';
import type { TipoEquipo } from './types';

type ModelosPorMarca = Readonly<Record<string, readonly string[]>>;

/**
 * Marcas y modelos que se sugieren al cargar un equipo. Son ayudas, nunca un límite: siempre se puede escribir otro.
 * Las marcas van de la más habitual a la menos; los modelos, del más nuevo al más viejo dentro de cada familia.
 * Una marca sin modelos se sugiere igual. En notebooks va la línea o el modelo más conocido, no cada código; las PC
 * (salvo Apple), los monitores y los TV no llevan modelos: son miles de códigos.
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
    Lenovo: [
      'IdeaPad Vibe 14', 'IdeaPad Vibe 15', 'IdeaPad Slim 5', 'IdeaPad Slim 3', 'IdeaPad 5', 'IdeaPad 3', 'IdeaPad 1', 'IdeaPad Flex 5',
      'IdeaPad Gaming 3', 'IdeaPad S145', 'IdeaPad S340', 'IdeaPad 330', 'IdeaPad 320', 'IdeaPad 310', 'IdeaPad 100', 'V14', 'V15',
      'V130', 'V110', 'V330', 'ThinkPad E16', 'ThinkPad E15', 'ThinkPad E14', 'ThinkPad L15', 'ThinkPad L14', 'ThinkPad T16',
      'ThinkPad T15', 'ThinkPad T14s', 'ThinkPad T14', 'ThinkPad T490', 'ThinkPad T480s', 'ThinkPad T480', 'ThinkPad T470',
      'ThinkPad T460', 'ThinkPad T450', 'ThinkPad T440', 'ThinkPad T430', 'ThinkPad T420', 'ThinkPad T410', 'ThinkPad X1 Carbon',
      'ThinkPad X1 Yoga', 'ThinkPad X13', 'ThinkPad X280', 'ThinkPad X270', 'ThinkPad X260', 'ThinkPad X250', 'ThinkPad X240',
      'ThinkPad X230', 'ThinkPad X220', 'ThinkBook 16', 'ThinkBook 15', 'ThinkBook 14', 'LOQ 17', 'LOQ 15', 'Legion 7', 'Legion 5 Pro',
      'Legion 5', 'Legion Slim 5', 'Legion Y540', 'Legion Y530', 'Legion Y520', 'Yoga 9', 'Yoga 7', 'Yoga Slim 7', 'Yoga 520', 'G50',
      'G40', 'G580', 'G480', 'G470', 'B50', 'Z50',
    ],
    HP: [
      '15-fd', '15-fc', '15-dy', '15-dw', '15-ef', '15-da', '15-db', '15-bs', '15-bw', '14-ep', '14-em', '14-dq', '14-dk', '14-cf',
      '14-cm', '14-bs', '250 G10', '250 G9', '250 G8', '250 G7', '250 G6', '255 G10', '255 G9', '255 G8', '255 G7', '255 G6', '240 G10',
      '240 G9', '240 G8', '240 G7', '240 G6', '245 G10', '245 G9', '245 G8', '245 G7', '245 G6', 'OmniBook Ultra', 'OmniBook X',
      'OmniBook 7', 'OmniBook 5', 'OmniBook 3', 'Pavilion Plus 14', 'Pavilion 15', 'Pavilion 14', 'Pavilion x360 15',
      'Pavilion x360 14', 'Pavilion Gaming 15', 'Pavilion g4', 'Pavilion g6', 'Pavilion g7', 'Pavilion dv4', 'Pavilion dv5',
      'Pavilion dv6', 'Pavilion dv7', 'Victus 16', 'Victus 15', 'Omen 17', 'Omen 16', 'Omen 15', 'Envy x360 15', 'Envy x360 13',
      'Envy 17', 'Envy 15', 'Envy 13', 'Spectre x360 14', 'Spectre x360 13', 'ProBook 455', 'ProBook 450', 'ProBook 445', 'ProBook 440',
      'ProBook 650', 'ProBook 640', 'EliteBook 850', 'EliteBook 845', 'EliteBook 840', 'EliteBook 830', 'EliteBook 820', 'ZBook 15',
      'Stream 14', 'Stream 11', 'Mini 210', 'Mini 110',
    ],
    Dell: [
      'Inspiron 3535', 'Inspiron 3530', 'Inspiron 3525', 'Inspiron 3520', 'Inspiron 3515', 'Inspiron 3511', 'Inspiron 3505',
      'Inspiron 3501', 'Inspiron 3593', 'Inspiron 3583', 'Inspiron 3581', 'Inspiron 3580', 'Inspiron 3576', 'Inspiron 3567',
      'Inspiron 3558', 'Inspiron 3543', 'Inspiron 3542', 'Inspiron 3537', 'Inspiron 3521', 'Inspiron 3467', 'Inspiron 3442',
      'Inspiron 3421', 'Inspiron 5593', 'Inspiron 5584', 'Inspiron 5577', 'Inspiron 5570', 'Inspiron 5567', 'Inspiron 5559',
      'Inspiron 5558', 'Inspiron 5515', 'Inspiron 5510', 'Inspiron 5502', 'Inspiron 5410', 'Inspiron 5402', 'Inspiron N5110',
      'Inspiron N5010', 'Inspiron N4110', 'Inspiron N4050', 'Inspiron N4010', 'Vostro 3590', 'Vostro 3580', 'Vostro 3578',
      'Vostro 3568', 'Vostro 3520', 'Vostro 3510', 'Vostro 3500', 'Vostro 3490', 'Vostro 3481', 'Vostro 3480', 'Vostro 3478',
      'Vostro 3468', 'Vostro 3420', 'Vostro 3405', 'Vostro 3401', 'Vostro 3400', 'Latitude 3520', 'Latitude 3510', 'Latitude 3500',
      'Latitude 3490', 'Latitude 3420', 'Latitude 3410', 'Latitude 3400', 'Latitude 5520', 'Latitude 5510', 'Latitude 5500',
      'Latitude 5490', 'Latitude 5480', 'Latitude 5440', 'Latitude 5430', 'Latitude 5420', 'Latitude 5410', 'Latitude 5400',
      'Latitude 7490', 'Latitude 7480', 'Latitude 7430', 'Latitude 7420', 'Latitude 7410', 'Latitude 7400', 'Latitude E7470',
      'Latitude E7450', 'Latitude E7440', 'Latitude E6440', 'Latitude E6430', 'Latitude E6420', 'Latitude E6410', 'Latitude E5470',
      'Latitude E5450', 'Latitude E5440', 'Pro 14 Plus', 'Pro 14', 'Pro 16', 'G15 5530', 'G15 5520', 'G15 5511', 'G15 5510', 'G5 5500',
      'G5 5590', 'G5 5587', 'G3 3500', 'G3 3590', 'G3 3579', 'XPS 17', 'XPS 16', 'XPS 15', 'XPS 14', 'XPS 13', 'Alienware m16',
      'Alienware m15',
    ],
    Asus: [
      'Vivobook 16 X1605', 'Vivobook 15 X1504', 'Vivobook 15 X1502', 'Vivobook 14 X1404', 'Vivobook 14 X1402', 'Vivobook 15 X515',
      'Vivobook 15 X513', 'Vivobook 15 X512', 'Vivobook 14 X415', 'Vivobook 14 X413', 'Vivobook Go 15 E1504', 'Vivobook Go 14 E1404',
      'Vivobook S16', 'Vivobook S15', 'Vivobook S14', 'Vivobook Pro 16', 'Vivobook Pro 15', 'Vivobook Pro 14', 'Vivobook Flip 14',
      'E510', 'E410', 'X509', 'X409', 'X507', 'X543', 'X541', 'X540', 'X441', 'X556', 'X555', 'X553', 'X551', 'X550', 'X200', 'K55',
      'K53', 'Zenbook Duo', 'Zenbook S 14', 'Zenbook S 13', 'Zenbook 14', 'Zenbook 13', 'TUF Gaming F16', 'TUF Gaming A16',
      'TUF Gaming F15', 'TUF Gaming A15', 'TUF Gaming FX505', 'TUF Gaming FX504', 'ROG Strix G17', 'ROG Strix G16', 'ROG Strix G15',
      'ROG Zephyrus G16', 'ROG Zephyrus G15', 'ROG Zephyrus G14', 'ROG Zephyrus M16', 'ExpertBook B9', 'ExpertBook B1', 'Eee PC 1015',
      'Eee PC 1000',
    ],
    Acer: [
      'Aspire Go 15', 'Aspire Go 14', 'Aspire Lite 15', 'Aspire 7 A715', 'Aspire 5 A517', 'Aspire 5 A515', 'Aspire 5 A514',
      'Aspire 3 A315', 'Aspire 3 A314', 'Aspire 1 A114', 'Aspire E5-576', 'Aspire E5-575', 'Aspire E5-573', 'Aspire E5-571',
      'Aspire E1-572', 'Aspire E1-571', 'Aspire E1-531', 'Aspire E1-510', 'Aspire ES1-572', 'Aspire ES1-531', 'Aspire ES1-511',
      'Aspire V5-571', 'Aspire V5-471', 'Aspire 5750', 'Aspire 5742', 'Aspire 5733', 'Aspire One D270', 'Aspire One D257',
      'Aspire One D255', 'Nitro V 16', 'Nitro V 15', 'Nitro 16', 'Nitro 5 AN517', 'Nitro 5 AN515', 'Swift Go 14', 'Swift 5', 'Swift 3',
      'Swift 1', 'Spin 5', 'Spin 3', 'Predator Helios Neo 16', 'Predator Helios 300', 'Predator Triton 300', 'TravelMate P2',
      'Extensa 15', 'Chromebook 314',
    ],
    Apple: [
      'MacBook Neo 13 (2026)', 'MacBook Air 15 M5 (2026)', 'MacBook Air 13 M5 (2026)', 'MacBook Air 15 M4 (2025)',
      'MacBook Air 13 M4 (2025)', 'MacBook Air 15 M3 (2024)', 'MacBook Air 13 M3 (2024)', 'MacBook Air 15 M2 (2023)',
      'MacBook Air 13 M2 (2022)', 'MacBook Air 13 M1 (2020)', 'MacBook Air 13 (2020)', 'MacBook Air 13 (2019)', 'MacBook Air 13 (2018)',
      'MacBook Air 13 (2017)', 'MacBook Air 13 (2015)', 'MacBook Air 13 (2014)', 'MacBook Air 13 (2013)', 'MacBook Air 13 (2012)',
      'MacBook Air 13 (2011)', 'MacBook Air 13 (2010)', 'MacBook Air 11 (2015)', 'MacBook Air 11 (2014)', 'MacBook Air 11 (2013)',
      'MacBook Air 11 (2012)', 'MacBook Air 11 (2011)', 'MacBook Air 11 (2010)', 'MacBook Pro 14 M6 (2026)',
      'MacBook Pro 16 M5 Pro/Max (2026)', 'MacBook Pro 14 M5 Pro/Max (2026)', 'MacBook Pro 14 M5 (2025)', 'MacBook Pro 16 M4 (2024)',
      'MacBook Pro 14 M4 (2024)', 'MacBook Pro 16 M3 (2023)', 'MacBook Pro 14 M3 (2023)', 'MacBook Pro 16 M2 (2023)',
      'MacBook Pro 14 M2 (2023)', 'MacBook Pro 13 M2 (2022)', 'MacBook Pro 16 M1 (2021)', 'MacBook Pro 14 M1 (2021)',
      'MacBook Pro 13 M1 (2020)', 'MacBook Pro 13 (2020)', 'MacBook Pro 16 (2019)', 'MacBook Pro 15 (2019)', 'MacBook Pro 13 (2019)',
      'MacBook Pro 15 (2018)', 'MacBook Pro 13 (2018)', 'MacBook Pro 15 (2017)', 'MacBook Pro 13 (2017)', 'MacBook Pro 15 (2016)',
      'MacBook Pro 13 (2016)', 'MacBook Pro 15 (2015)', 'MacBook Pro 13 (2015)', 'MacBook Pro 15 (2014)', 'MacBook Pro 13 (2014)',
      'MacBook Pro 15 (2013)', 'MacBook Pro 13 (2013)', 'MacBook Pro 15 (2012)', 'MacBook Pro 13 (2012)', 'MacBook Pro 15 (2011)',
      'MacBook Pro 13 (2011)', 'MacBook Pro 15 (2010)', 'MacBook Pro 13 (2010)', 'MacBook Pro 15 (2009)', 'MacBook Pro 13 (2009)',
      'MacBook Pro 17 (2011)', 'MacBook Pro 17 (2010)', 'MacBook Pro 17 (2009)', 'MacBook 12 (2017)', 'MacBook 12 (2016)',
      'MacBook 12 (2015)',
    ],
    Samsung: [
      'Galaxy Book5 Pro 360', 'Galaxy Book5 Pro', 'Galaxy Book5 360', 'Galaxy Book5', 'Galaxy Book4 Ultra', 'Galaxy Book4 Pro 360',
      'Galaxy Book4 Pro', 'Galaxy Book4 360', 'Galaxy Book4', 'Galaxy Book3 Ultra', 'Galaxy Book3 Pro 360', 'Galaxy Book3 Pro',
      'Galaxy Book3 360', 'Galaxy Book3', 'Galaxy Book2 Pro 360', 'Galaxy Book2 Pro', 'Galaxy Book2 360', 'Galaxy Book2',
      'Galaxy Book Pro 360', 'Galaxy Book Pro', 'Galaxy Book Go', 'Galaxy Book', 'NP550', 'NP530', 'NP370', 'NP350', 'NP300', 'NP270',
      'RV511', 'RV420', 'RV415', 'RV411', 'R480', 'R440', 'R430', 'N150', 'N148',
    ],
    Exo: [
      'Smart E18', 'Smart E17', 'Smart T38', 'Cloudbook E15',
    ],
    Bangho: [
      'MAX L5', 'MAX L4', 'BES X4 Pro', 'BES X4', 'BES E6', 'BES T5',
    ],
    'Positivo BGH': [
      'AT 525LN', 'A1100i', 'F-800',
    ],
    Noblex: [],
    MSI: [
      'Katana 17', 'Katana 15', 'Katana GF66', 'Cyborg 15', 'Thin 15', 'GF75 Thin', 'GF65 Thin', 'GF63 Thin', 'Modern 15', 'Modern 14',
      'Prestige 15', 'Prestige 14', 'Pulse 15', 'Pulse GL66', 'Crosshair 15', 'Vector GP66', 'Raider GE76', 'Stealth 16', 'Stealth 15M',
      'GS65 Stealth', 'Bravo 15', 'Alpha 15', 'GL63', 'GL62', 'GP62', 'GE62',
    ],
    Gigabyte: [
      'Gaming A16', 'G7', 'G6', 'G5', 'A7', 'A5', 'Aorus 17', 'Aorus 16X', 'Aorus 15', 'Aero 16', 'Aero 15',
    ],
    Toshiba: [
      'Satellite L50', 'Satellite L855', 'Satellite L845', 'Satellite L755', 'Satellite L745', 'Satellite L655', 'Satellite L645',
      'Satellite L505', 'Satellite L455', 'Satellite L305', 'Satellite C55', 'Satellite C855', 'Satellite C845', 'Satellite C655',
      'Satellite S55', 'Satellite A305', 'Satellite A215', 'NB505', 'NB205',
    ],
    Sony: [
      'Vaio SVF15', 'Vaio SVF14', 'Vaio SVE15', 'Vaio SVE14', 'Vaio SVT13', 'Vaio VPCEH', 'Vaio VPCEG', 'Vaio VPCEE', 'Vaio VPCEB',
      'Vaio VPCEA', 'Vaio VPCCW', 'Vaio VGN-NW', 'Vaio VGN-NR', 'Vaio VGN-FZ', 'Vaio VGN-CR',
    ],
    Huawei: [
      'MateBook D 16', 'MateBook D 15', 'MateBook D 14', 'MateBook X Pro', 'MateBook 14', 'MateBook 13',
    ],
    LG: [
      'Gram 17', 'Gram 16', 'Gram 15', 'Gram 14',
    ],
    Microsoft: [
      'Surface Laptop 7', 'Surface Laptop 6', 'Surface Laptop 5', 'Surface Laptop 4', 'Surface Laptop 3', 'Surface Laptop 2',
      'Surface Laptop', 'Surface Laptop Go 3', 'Surface Laptop Go 2', 'Surface Laptop Go', 'Surface Laptop Studio 2',
      'Surface Laptop Studio', 'Surface Book 3', 'Surface Book 2', 'Surface Book',
    ],
    Compaq: [
      'Presario CQ62', 'Presario CQ61', 'Presario CQ60', 'Presario CQ57', 'Presario CQ56', 'Presario CQ50', 'Presario CQ45',
      'Presario CQ43', 'Presario CQ42', 'Presario CQ40', 'Presario V6000', 'Presario V3000', 'Presario F700', 'Presario F500',
      'Presario C700',
    ],
    Gateway: [
      'NE56', 'NV57', 'NV55', 'NV53', 'NV52',
    ],
    CX: [],
    PCBox: [],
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
    Armada: [], HP: [], Dell: [], Lenovo: [], Exo: [], Bangho: [], Apple: [
      'iMac 24 M4 (2024)', 'iMac 24 M3 (2023)', 'iMac 24 M1 (2021)', 'iMac 27 (2020)', 'iMac 27 (2019)', 'iMac 27 (2017)',
      'iMac 27 (2015)', 'iMac 27 (2014)', 'iMac 27 (2013)', 'iMac 27 (2012)', 'iMac 27 (2011)', 'iMac 27 (2010)', 'iMac 21.5 (2019)',
      'iMac 21.5 (2017)', 'iMac 21.5 (2015)', 'iMac 21.5 (2014)', 'iMac 21.5 (2013)', 'iMac 21.5 (2012)', 'iMac 21.5 (2011)',
      'iMac 21.5 (2010)', 'Mac mini M4 (2024)', 'Mac mini M2 (2023)', 'Mac mini M1 (2020)', 'Mac mini (2018)', 'Mac mini (2014)',
      'Mac mini (2012)', 'Mac mini (2011)', 'Mac mini (2010)', 'Mac Studio M5 (2026)', 'Mac Studio (2025)', 'Mac Studio (2023)',
      'Mac Studio (2022)', 'Mac Pro (2023)', 'Mac Pro (2019)', 'Mac Pro (2013)',
    ], Asus: [], Acer: [], MSI: [], Gigabyte: [], CX: [], PCBox: [],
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
