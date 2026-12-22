/* Маркетплейс NLS · концепт B (референс GridNest).
   Демо-данные: цены, остатки и характеристики вымышлены и нужны только для показа. */
window.D = (() => {
  'use strict';

  const cats = [
    { id: 'all', name: 'Все' },
    { id: 'cable', name: 'Кабели и оптика' },
    { id: 'node', name: 'Оборудование узлов' },
    { id: 'server', name: 'Серверы' },
    { id: 'parts', name: 'Комплектующие' },
    { id: 'build', name: 'Стройка и безопасность' },
  ];

  // model — какую 3D-модель рисовать на карточке; step — шаг количества при добавлении
  const products = [
    { id: 'okl48', cat: 'cable', model: 'spool', name: 'Кабель оптический ОКЛ-48', spec: '48 волокон G.652D · 2,7 кН · бухта 2 км', price: 520, unit: 'м', step: 100, stock: 'Алматы: 18 км' },
    { id: 'okl12', cat: 'cable', model: 'spool2', name: 'Кабель оптический ОКЛ-12', spec: '12 волокон · для стояков и разводки по улицам', price: 290, unit: 'м', step: 100, stock: 'Алматы: 9 км' },
    { id: 'drop', cat: 'cable', model: 'coil', name: 'Кабель абонентский FTTH', spec: '1 волокно G.657A · плоский · бухта 1 км', price: 85, unit: 'м', step: 100, stock: 'Алматы: 40 км' },
    { id: 'utp6', cat: 'cable', model: 'box305', name: 'Витая пара U/UTP Cat.6', spec: '4 × 2 × 0,57 мм · LSZH · коробка 305 м', price: 48000, unit: 'шт', step: 1, stock: 'Алматы: 64 шт' },
    { id: 'mtok', cat: 'cable', model: 'closure', name: 'Муфта оптическая МТОК-96', spec: 'до 96 сварок · IP68 · 4 ввода', price: 38000, unit: 'шт', step: 1, stock: 'Алматы: 41 шт' },
    { id: 'plc8', cat: 'cable', model: 'splitter', name: 'Сплиттер PLC 1:8', spec: 'SC/APC · потери 10,5 дБ · модуль', price: 6800, unit: 'шт', step: 1, stock: 'Алматы: 520 шт' },
    { id: 'odf96', cat: 'node', model: 'odf', name: 'Оптический кросс 96 портов', spec: '2U · SC/APC · кассеты для сварки', price: 64000, unit: 'шт', step: 1, stock: 'Алматы: 22 шт' },
    { id: 'olt16', cat: 'node', model: 'olt', name: 'OLT GPON на 16 портов', spec: '16 × GPON · 4 × 10G SFP+ · 1U', price: 1450000, unit: 'шт', step: 1, stock: 'Алматы: 6 шт' },
    { id: 'sfp', cat: 'node', model: 'sfp', name: 'Модуль SFP GPON OLT C+', spec: '2,5G / 1,25G · до 20 км · SC/UPC', price: 38000, unit: 'шт', step: 1, stock: 'Алматы: 210 шт' },
    { id: 'ont', cat: 'node', model: 'ont', name: 'Абонентский терминал ONT GPON', spec: '1 × GPON SC/APC · 4 × 1G LAN · Wi-Fi 6', price: 24000, unit: 'шт', step: 1, stock: 'Алматы: 380 шт' },
    { id: 'sw48', cat: 'node', model: 'switch', name: 'Коммутатор доступа 48 портов', spec: '48 × 1G PoE+ · 4 × 10G SFP+ · L2+', price: 520000, unit: 'шт', step: 1, stock: 'Алматы: 14 шт' },
    { id: 'rack42', cat: 'node', model: 'rack', name: 'Шкаф серверный 42U', spec: '600 × 1000 мм · до 1000 кг · перфодвери', price: 410000, unit: 'шт', step: 1, stock: 'Алматы: 9 шт' },
    { id: 'ups3', cat: 'node', model: 'ups', name: 'ИБП онлайн 3 кВА', spec: 'двойное преобразование · 8 минут на батареях', price: 690000, unit: 'шт', step: 1, stock: 'Алматы: 7 шт' },
    { id: 'rrl', cat: 'node', model: 'rrl', name: 'Радиорелейный комплект 70/80 ГГц', spec: '2 терминала · антенны 0,3 м · 10 Гбит/с · до 5 км', price: 3600000, unit: 'компл.', step: 1, stock: 'Алматы: 3 компл.' },
    { id: 'srv2u', cat: 'server', model: 'server', name: 'Сервер NLS R2, 2U', spec: '2 × 32 ядра · 1 ТБ DDR5 · 8 × NVMe 3,84 ТБ', price: 11900000, unit: 'шт', step: 1, stock: 'под заказ, 10 дней' },
    { id: 'nvme', cat: 'parts', model: 'drive', name: 'Накопитель NVMe U.2 3,84 ТБ', spec: 'PCIe 4.0 · 1 DWPD · горячая замена', price: 380000, unit: 'шт', step: 1, stock: 'Алматы: 36 шт' },
    { id: 'ddr5', cat: 'parts', model: 'dimm', name: 'Память DDR5 RDIMM 64 ГБ', spec: '4800 МГц · ECC · 2Rx4', price: 210000, unit: 'шт', step: 1, stock: 'Алматы: 88 шт' },
    { id: 'cpu32', cat: 'parts', model: 'cpu', name: 'Процессор 32 ядра', spec: '2,8 ГГц · 240 Вт · 128 линий PCIe', price: 1900000, unit: 'шт', step: 1, stock: 'Алматы: 4 шт' },
    { id: 'psu16', cat: 'parts', model: 'psu', name: 'Блок питания 1600 Вт', spec: '80 PLUS Platinum · горячая замена', price: 160000, unit: 'шт', step: 1, stock: 'Алматы: 19 шт' },
    { id: 'fan60', cat: 'parts', model: 'fan', name: 'Вентилятор 60 мм', spec: '60 × 56 мм · 18 000 об/мин · горячая замена', price: 18000, unit: 'шт', step: 1, stock: 'Алматы: 140 шт' },
    { id: 'nic25', cat: 'parts', model: 'nic', name: 'Сетевая карта 2 × 25 Гбит/с', spec: 'SFP28 · PCIe 4.0 x8', price: 240000, unit: 'шт', step: 1, stock: 'Алматы: 12 шт' },
    { id: 'kks2', cat: 'build', model: 'well', name: 'Колодец кабельный ККС-2', spec: 'железобетон · люк типа Т · 1,0 × 1,3 м', price: 95000, unit: 'шт', step: 1, stock: 'Алматы: 30 шт' },
    { id: 'pnd40', cat: 'build', model: 'pipe', name: 'Труба ПНД 40 мм для кабеля', spec: 'SDR 13,6 · бухта 200 м', price: 450, unit: 'м', step: 200, stock: 'Алматы: 6 км' },
    { id: 'cab', cat: 'build', model: 'cabinet', name: 'Шкаф уличный антивандальный', spec: 'IP55 · 12U · обогрев и вентиляция', price: 260000, unit: 'шт', step: 1, stock: 'Алматы: 11 шт' },
    { id: 'cam4', cat: 'build', model: 'camera', name: 'IP-камера уличная 4 Мп', spec: 'ИК-подсветка 40 м · PoE · IP67', price: 68000, unit: 'шт', step: 1, stock: 'Алматы: 75 шт' },
    { id: 'nvr', cat: 'build', model: 'nvr', name: 'Видеорегистратор 32 канала', spec: '4 диска · 4K · архив 30 дней', price: 520000, unit: 'шт', step: 1, stock: 'Алматы: 5 шт' },
    { id: 'intercom', cat: 'build', model: 'intercom', name: 'Домофонная панель IP', spec: 'вызов на смартфон · RFID · IP65', price: 145000, unit: 'шт', step: 1, stock: 'Алматы: 18 шт' },
    { id: 'ap', cat: 'build', model: 'ap', name: 'Точка доступа Wi-Fi уличная', spec: 'Wi-Fi 6 · 2 × 2 · IP67 · PoE', price: 98000, unit: 'шт', step: 1, stock: 'Алматы: 26 шт' },
    // детали сервера, которые видны только в разборке
    { id: 'screws', cat: 'parts', hidden: true, name: 'Винты крышки M3 × 6, Torx T10', spec: 'комплект 8 шт · нержавеющая сталь', price: 1200, unit: 'компл.', step: 1 },
    { id: 'lid', cat: 'parts', hidden: true, name: 'Крышка корпуса 2U', spec: 'сталь 1 мм · порошковая окраска', price: 38000, unit: 'шт', step: 1 },
    { id: 'hs', cat: 'parts', hidden: true, name: 'Радиатор процессора 2U', spec: 'медное основание · 4 винта', price: 42000, unit: 'шт', step: 1 },
    { id: 'mb', cat: 'parts', hidden: true, name: 'Материнская плата на 2 процессора', spec: '16 слотов DDR5 · 10 стоек крепления', price: 1150000, unit: 'шт', step: 1 },
    { id: 'chassis', cat: 'parts', hidden: true, name: 'Шасси 2U с салазками', spec: '438 × 87 × 730 мм · рельсы в комплекте', price: 310000, unit: 'шт', step: 1 },
  ];

  const services = [
    { id: 's-design', icon: 'plan', name: 'Проектирование сети района', text: 'Трассы, узлы связи, расчёт волокон и бюджета затухания. Проект для экспертизы.', price: 350000, from: true, unit: 'проект' },
    { id: 's-mount', icon: 'tools', name: 'Монтаж СКС и пусконаладка', text: 'Прокладка, сварка, проверка рефлектометром и паспорт трассы.', price: 6500, from: true, unit: 'порт' },
    { id: 's-video', icon: 'camera', name: 'Видеонаблюдение под ключ', text: 'Камеры, регистратор, доступ жильцам и УК, архив 30 дней.', price: 12000, from: true, unit: 'камера' },
    { id: 's-net', icon: 'wifi', name: 'Интернет и IP-ТВ для жилого комплекса', text: 'Подключение дома к сети NLS: тарифы для жильцов с первого дня.', price: 0, unit: 'дом', deal: true },
    { id: 's-dc', icon: 'server', name: 'Серверная и колокация в ЦОД NLS', text: 'Стойка, питание по схеме 2N, охлаждение, доступ инженеров круглосуточно.', price: 45000, from: true, unit: '1U в месяц' },
    { id: 's-sla', icon: 'shield', name: 'Обслуживание 24/7', text: 'Мониторинг сети района, выезд бригады и замена оборудования по SLA.', price: 150000, from: true, unit: 'месяц' },
  ];

  // Макет района на первом экране: история стройки по прокрутке. Для каждого этапа — когда он идёт относительно стройки,
  // сколько длится работа NLS, что получает застройщик и что ставим. Месяцы, сроки и количества демонстрационные.
  // at — месяц стройки, на котором стоит этап на шкале; span — месяцы работ NLS (0 — начало стройки).
  const tour = [
    { id: 'all', pill: 'Район', title: 'Сеть района от проекта до заселения', items: [] },
    { id: 'plan', pill: 'Проект', at: -1, span: [-2, 0], when: 'За 2 месяца до начала стройки', dur: '3–4 недели', title: 'Проект сети вместе с проектом района', text: 'Выезжаем на участок, получаем технические условия и проектируем трассы, колодцы, узел связи и разводку в каждом доме. Проект сети сверяем с генпланом застройщика.', gets: 'Проект и смету сети до начала стройки: потом ничего не переделываем.', items: [['s-design', 1]] },
    { id: 'dig', pill: 'Трубы и колодцы', at: 1, span: [0, 2], when: 'Нулевой цикл, пока открыты траншеи', dur: '4–6 недель', title: 'Трубы и колодцы до асфальта', text: 'Пока на участке работает техника, укладываем трубы ПНД в общие траншеи и ставим колодцы ККС-2. Трубы сразу заводим в подвалы будущих домов.', gets: 'Готовые каналы под кабель: асфальт и газоны потом не вскрывают.', items: [['pnd40', 1600], ['kks2', 12]], cat: 'build' },
    { id: 'ring', pill: 'Магистраль и узел', at: 2.5, span: [1, 4], when: 'Пока строят первые этажи', dur: '5–6 недель', title: 'Кольцо оптики и узел связи', text: 'Задуваем в трубы кабель на 48 волокон, ставим муфты в колодцах и собираем узел связи: кросс, OLT, коммутатор и ИБП. Кольцо подключаем к ЦОД NLS.', gets: 'Сеть с резервом: если кабель повредят, связь пойдёт по другой стороне кольца.', items: [['okl48', 1600], ['mtok', 8], ['rack42', 1], ['odf96', 2], ['olt16', 1], ['sw48', 1], ['sfp', 8], ['ups3', 1]], cat: 'node' },
    { id: 'rrl', pill: 'Склад за рекой', at: 4, span: [4, 4.3], when: 'Когда объект нужен на связи раньше кабеля', dur: '2 дня', title: 'Радиорелейная линия через реку', text: 'Склад застройщика стоит за рекой, кабель туда тянуть долго. Ставим антенны на мачтах узла связи и склада и настраиваем канал.', gets: 'Канал до 10 Гбит/с через реку без земляных работ.', items: [['rrl', 1], ['cab', 1], ['ups3', 1]], cat: 'node' },
    { id: 'frame', pill: 'Каркас ЖК', at: 6.5, span: [2, 11], when: 'Монолит, этаж за этажом', dur: 'Вместе со стройкой', title: 'Стояки растут вместе с этажами', text: 'Следим, чтобы строители заложили слаботочный стояк и ниши этажных щитов по нашему проекту. Штабу стройки даём интернет, на кран и въезд ставим камеры.', gets: 'Дома готовы к разводке сети, стройка под камерами.', items: [['cam4', 4], ['ap', 1], ['cab', 1], ['s-video', 4]], cat: 'build' },
    { id: 'biz', pill: 'Бизнес-центр', at: 9, span: [8, 11], when: 'Под отделку арендаторов', dur: '4 недели', title: 'Бизнес-центр: два ввода и серверная', text: 'Два ввода оптики приходят с разных сторон кольца. В серверной на первом этаже ставим шкаф с коммутаторами, на этажах — коммутаторы доступа и точки Wi-Fi.', gets: 'Арендаторы заезжают с готовым интернетом, белыми IP-адресами и телефонией.', items: [['rack42', 1], ['sw48', 10], ['sfp', 24], ['utp6', 30], ['ap', 20], ['ups3', 1]], cat: 'node' },
    { id: 'cot', pill: 'Коттеджи', at: 10, span: [9, 10], when: 'Когда стоят опоры освещения', dur: '2 недели', title: 'Коттеджи: оптика по опорам', text: 'Вдоль улицы подвешиваем кабель на опоры, в коробках на опорах ставим сплиттеры 1:8 и от них заводим абонентский кабель в каждый дом.', gets: 'Оптика в каждом доме без раскопок на участках.', items: [['okl12', 900], ['plc8', 2], ['drop', 1100], ['ont', 14], ['s-mount', 14]], cat: 'cable' },
    { id: 'flats', pill: 'Квартиры', at: 12, span: [11, 14], when: 'Отделка, перед заселением', dur: '6–8 недель', title: 'Оптика в каждую квартиру', text: 'В домовом узле ставим кросс и сплиттеры, по стоякам ведём оптику к этажным щитам, оттуда в квартиры к терминалам. У подъездов ставим IP-домофоны.', gets: 'Жилец получает ключи и в тот же день включает интернет, ТВ и домофон в приложении.', items: [['odf96', 4], ['okl12', 500], ['plc8', 40], ['drop', 4600], ['ont', 304], ['intercom', 8], ['s-mount', 304]], cat: 'cable' },
    { id: 'cam', pill: 'Дворы', at: 13.5, span: [13, 14], when: 'Благоустройство дворов', dur: '3 недели', title: 'Камеры и Wi-Fi во дворах', text: 'Ставим камеры у подъездов, у школы и на въездах, архив пишет видеорегистратор в узле связи. В сквере и на школьном стадионе работает Wi-Fi.', gets: 'Жильцы и управляющая компания смотрят камеры в приложении.', items: [['cam4', 24], ['nvr', 1], ['ap', 6], ['sw48', 1], ['s-video', 24]], cat: 'build' },
    { id: 'done', pill: 'Сдача', at: 15, span: [15, 16], when: 'Ввод района и заселение', dur: 'С первого дня', title: 'Район на связи с первого дня', text: 'Проверяем каждую линию рефлектометром, передаём исполнительную документацию и берём сеть на обслуживание: круглосуточный мониторинг и выезд бригады по SLA.', gets: 'Готовая сеть района и один подрядчик на всё, от проекта до обслуживания.', items: [['s-sla', 12]] },
  ];
  // шкала стройки на первом экране: месяцы от и до
  const months = [-2, 16];
  // Месяц стройки для позиции истории T: 0 — вступление, 1…10 — этапы по порядку, между этапами месяц идёт равномерно
  const AT = [months[0]].concat(tour.slice(1).map((s) => s.at));
  function monthAt(T) {
    const n = AT.length - 1;
    if (!(T > 0)) return AT[0];
    if (T >= n) return Math.min(months[1], AT[n] + (T - n) * (months[1] - AT[n]));
    const k = Math.floor(T);
    return AT[k] + (AT[k + 1] - AT[k]) * (T - k);
  }

  // Разборка сервера: шаги по порядку
  const steps = [
    { key: 'screws', short: 'Винты', title: 'Винты крышки', text: '8 винтов M3 × 6 по периметру крышки. Откручиваем по одному и кладём на магнитный лоток, чтобы ни один не потерялся.', parts: [['screws', 1]] },
    { key: 'lid', short: 'Крышка', title: 'Верхняя крышка', text: 'Сдвигаем назад на 15 мм и поднимаем. Под крышкой воздушный тоннель: воздух идёт от дисков к блокам питания.', parts: [['lid', 1]] },
    { key: 'drives', short: 'Диски', title: 'Накопители NVMe', text: '8 отсеков спереди. Горячая замена: диск вынимается за рычаг без остановки сервера.', parts: [['nvme', 8]] },
    { key: 'fans', short: 'Вентиляторы', title: 'Стена вентиляторов', text: '6 вентиляторов 60 мм по схеме N+1: при отказе одного сервер продолжает работу.', parts: [['fan60', 6]] },
    { key: 'psu', short: 'Питание', title: 'Блоки питания', text: '2 блока по 1600 Вт, резерв 1+1. Каждый подключается к своей линии питания стойки.', parts: [['psu16', 2]] },
    { key: 'cpu', short: 'Процессоры', title: 'Радиаторы и процессоры', text: 'Каждый радиатор держат 4 винта, откручиваем крест-накрест. Под радиаторами два процессора по 32 ядра.', parts: [['hs', 2], ['cpu32', 2]] },
    { key: 'ram', short: 'Память', title: 'Оперативная память', text: '16 модулей DDR5 по 64 ГБ, всего 1 ТБ. По 8 каналов на процессор, модули ставятся парами.', parts: [['ddr5', 16]] },
    { key: 'nic', short: 'Сеть', title: 'Сетевая карта', text: '2 порта по 25 Гбит/с: канал от сервера к коммутатору узла связи района.', parts: [['nic25', 1]] },
    { key: 'board', short: 'Плата', title: 'Плата и шасси', text: 'Материнская плата держится на 10 стойках. Шасси 2U встаёт в шкаф на салазках.', parts: [['mb', 1], ['chassis', 1]] },
  ];

  const byId = {};
  products.forEach((p) => { byId[p.id] = p; });
  services.forEach((s) => { byId[s.id] = { id: s.id, name: s.name, spec: s.text, price: s.price, unit: s.unit, service: true }; });

  // ---------- Конструктор района ----------
  // 1 единица сцены = 2 м. Участок 72 × 44 ед., дорога и узел связи — с южной стороны.
  const TYPES = {
    res: { name: 'Жилой квартал', w: 7, d: 11, fh: 1.5, maxB: 12, minF: 3, maxF: 25, unit: 'кв.', units: 'квартир', per: 'Квартир на этаже', def: { b: 6, f: 12, a: 6 } },
    cot: { name: 'Коттеджный посёлок', w: 5, d: 5, fh: 1.6, maxB: 18, minF: 1, maxF: 3, unit: 'дом.', units: 'домов', per: '', def: { b: 12, f: 2, a: 1 } },
    biz: { name: 'Бизнес-парк', w: 10, d: 10, fh: 1.8, maxB: 6, minF: 2, maxF: 20, unit: 'оф.', units: 'офисов', per: 'Офисов на этаже', def: { b: 4, f: 9, a: 8 } },
  };
  const PLOT = { x0: -36, x1: 36, z0: -24, z1: 20, service: 17.5, node: { x: -33, z: 22.5 } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const plen = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]); return s; };

  function layout(p) {
    const t = TYPES[p.type];
    const b = clamp(p.b, 1, t.maxB), f = clamp(p.f, t.minF, t.maxF);
    const rows = p.type === 'cot' ? (b > 12 ? 3 : b > 6 ? 2 : 1) : (b > 4 ? 2 : 1);
    const cols = Math.ceil(b / rows);
    const xL = -26, xR = 32, span = (xR - xL) / cols;
    const rowZ = rows === 1 ? [0] : rows === 2 ? [-11, 7] : [-15, -2, 11];
    const bs = [];
    for (let i = 0; i < b; i++) {
      const r = Math.floor(i / cols), c = i % cols, row = rows - 1 - r;
      bs.push({ i, x: xL + span * (c + 0.5), z: rowZ[row], w: t.w, d: t.d, f, fh: t.fh, row, col: c });
    }
    const sz = PLOT.service;
    const branches = bs.map((q) => {
      const face = q.z + q.d / 2;
      if (q.row === rows - 1) return [[q.x, sz], [q.x, face]];
      const lane = q.col < cols - 1 ? q.x + span / 2 : q.x - span / 2;
      const zr = face + 2.2;
      return [[lane, sz], [lane, zr], [q.x, zr], [q.x, face]];
    });
    const maxX = Math.max(...branches.map((br) => br[0][0]));
    const nx = PLOT.node.x + 1.5;
    const trunk = [[nx, PLOT.node.z - 1], [nx, sz], [maxX, sz]];
    const trunkLen = plen(trunk);
    const branchLen = branches.reduce((s, br) => s + plen(br), 0);
    return { type: p.type, t, b, f, rows, cols, span, bs, trunk, branches, trunkLen, branchLen };
  }

  function line(id, qty, priceOverride) {
    const it = byId[id];
    if (!it || !(qty > 0)) return null;
    const price = priceOverride != null ? priceOverride : it.price;
    return { key: id, id, name: it.name, spec: it.spec, unit: it.unit, price, qty, sum: price * qty };
  }

  function bom(p) {
    const L = layout(p);
    const b = L.b, f = L.f, a = p.type === 'cot' ? 1 : clamp(p.a, 1, 12);
    const units = p.type === 'cot' ? b : b * f * a;
    const toM = (u) => Math.ceil((u * 2 * 1.15) / 10) * 10;
    const trunkM = toM(L.trunkLen), branchM = toM(L.branchLen);
    const riserM = p.type === 'cot' ? 0 : Math.ceil((b * f * 3.2 * 1.1) / 10) * 10;
    const pon = Math.ceil(units / 64);
    const olt = Math.ceil(pon / 16);
    const spl = Math.ceil(units / 64) + Math.ceil(units / 8);
    const cams = p.video ? b * (p.type === 'cot' ? 1 : 4) + 6 : 0;
    const aps = p.wifi ? (p.type === 'cot' ? Math.ceil(b / 3) : b) + 2 : 0;
    const entr = p.intercom ? (p.type === 'cot' ? b : b * Math.max(1, Math.round(a / 4))) : 0;
    const poe = cams + aps ? Math.ceil((cams + aps) / 44) : 0;
    const racks = 1 + (p.server ? 1 : 0);
    const groups = [
      { name: 'Кабели и трасса', lines: [line('okl48', trunkM + branchM), line('okl12', riserM), line('drop', units * 15), line('pnd40', trunkM + branchM), line('kks2', Math.ceil(trunkM / 60) + 1), line('mtok', Math.ceil(b / 3) + 1)] },
      { name: 'Узел связи', lines: [line('olt16', olt), line('sfp', pon), line('rack42', racks), line('ups3', racks), line('odf96', 1)] },
      { name: p.type === 'cot' ? 'Улицы посёлка' : 'Дома', lines: [p.type === 'cot' ? line('cab', Math.ceil(b / 6)) : line('odf96', b), line('plc8', spl)] },
      { name: 'Безопасность и Wi-Fi', lines: [line('cam4', cams), line('nvr', cams ? Math.ceil(cams / 32) : 0), line('intercom', entr), line('ap', aps), line('sw48', poe)] },
      { name: 'Серверная', lines: [p.server ? line('srv2u', 2) : null] },
      { name: 'Работы NLS', works: true, lines: [line('s-design', 1, 350000 + 45000 * b), line('s-mount', units), line('s-video', cams)] },
    ];
    groups.forEach((g) => { g.lines = g.lines.filter(Boolean); g.sum = g.lines.reduce((s, l) => s + l.sum, 0); });
    const gs = groups.filter((g) => g.lines.length);
    const total = gs.reduce((s, g) => s + g.sum, 0);
    const works = gs.filter((g) => g.works).reduce((s, g) => s + g.sum, 0);
    const weeks = 3 + Math.ceil(b / 3) + (p.video ? 1 : 0) + (p.server ? 1 : 0) + (p.type === 'cot' ? 0 : Math.ceil(f / 12));
    const stages = [['Проект', 0.15], ['Магистраль и колодцы', 0.3], ['Узел связи', 0.15], ['Разводка по домам', 0.3], ['Запуск услуг', 0.1]];
    return { L, units, ports: pon * 64, pon, cams, aps, groups: gs, total, works, equip: total - works, weeks, stages, fiberM: trunkM + branchM + riserM };
  }

  // Подключение отдельного дома в городе (карточка выбранного дома)
  function houseKit(h) {
    const apts = h.apts;
    return [line('odf96', 1), line('okl12', Math.ceil((h.floors * 3.2 * 1.1) / 10) * 10 + 60), line('plc8', Math.ceil(apts / 8) + 1), line('drop', apts * 15), line('s-mount', apts)].filter(Boolean);
  }
  function videoKit(h) {
    const n = h.kind === 'house' ? 1 : 4;
    return [line('cam4', n), line('s-video', n)].filter(Boolean);
  }
  function serverParts() {
    const out = [];
    steps.forEach((s) => s.parts.forEach(([id, q]) => { const l = line(id, q); if (l) out.push(Object.assign(l, { step: s.title })); }));
    return out;
  }

  return { cats, products, services, tour, months, monthAt, steps, byId, TYPES, PLOT, layout, bom, line, houseKit, videoKit, serverParts };
})();
