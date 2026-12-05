// Requirement 6, the associations of all classes (names only), and requirement 7,
// the class models (attributes and operations). The models are read from the
// backend sources. The build fails if a class is missing or a line has no basis.
'use strict';
const path = require('path');
const drawio = require('./drawio');
const { INK, FILL, shapeStyle, Svg } = require('./svg');
const { parseProject } = require('./csharp');

const TYPES = parseProject(path.join(__dirname, '..', '..', 'wayfare-backend'));
const GREY = '#eceaea';

// Framework types the project builds on, drawn grey.
const EXTERNAL = {
  IdentityUser: '«ASP.NET Identity»',
  'IdentityDbContext<ApplicationUser>': '«ASP.NET Identity»',
  'UserManager<ApplicationUser>': '«ASP.NET Identity»',
};

function stereotype(name) {
  if (EXTERNAL[name]) return EXTERNAL[name];
  const t = TYPES.get(name);
  if (!t) throw new Error(`Unknown class: ${name}`);
  if (t.kind === 'interface') return '«interface»';
  if (t.kind === 'enum') return '«enumeration»';
  if (t.kind === 'record') return '«record»';
  if (t.folder === 'Controllers') return '«controller»';
  if (t.folder === 'Migrations') return '«migration»';
  return t.isStatic ? '«static»' : '';
}

/* A class box: title, attribute rows, operation rows. */

const ROW = 19;

function drawBox(s, x, y, w, name, attrs = [], ops = []) {
  const st = stereotype(name);
  const fill = EXTERNAL[name] ? GREY : FILL;
  const head = st ? 46 : 32;
  const section = (rows) => (rows.length ? rows.length * ROW + 10 : 0);
  const ah = section(attrs);
  const oh = section(ops);
  const h = Math.max(head + ah + oh, 56);
  const top = attrs.length || ops.length ? head : h;
  s.quiet(() => {
    s.rect(x, y, w, h, { fill: attrs.length || ops.length ? '#fff' : fill });
    s.rect(x, y, w, top, { fill });
    if (st) {
      s.text(x + w / 2, y + top / 2 - 9, st, { size: 12 });
      s.text(x + w / 2, y + top / 2 + 10, name, { size: 14.5, bold: true });
    } else {
      s.text(x + w / 2, y + top / 2, name, { size: 14.5, bold: true });
    }
    // Static members are underlined, as UML does.
    const rows = (list, from) => list.forEach((r, i) => {
      s.text(x + 10 + r.indent, y + from + 14 + i * ROW, r.text, { size: 13, anchor: 'start', underline: r.underline });
    });
    rows(attrs, head);
    if (ah && oh) s.line(x, y + head + ah, x + w, y + head + ah);
    rows(ops, head + ah);
  });

  const title = st ? `<span style="font-weight:normal;font-size:12px">${drawio.html(st)}</span><br>${drawio.html(name)}` : drawio.html(name);
  const cell = { x, y, w, h, value: title, merge: false };
  if (!attrs.length && !ops.length) {
    s.d.vertex({ ...cell, style: `rounded=0;whiteSpace=wrap;fontStyle=1;fontSize=14;fontColor=${INK};${shapeStyle({ fill })}` });
  } else {
    const box = s.d.vertex({ ...cell, style: `swimlane;startSize=${head};collapsible=0;swimlaneFillColor=#ffffff;fontStyle=1;fontSize=14;fontColor=${INK};${shapeStyle({ fill })}` });
    const rows = (list, from) => list.forEach((r, i) => s.d.child(box, r.indent, from + 5 + i * ROW, w - r.indent, ROW, drawio.html(r.text),
      `text;html=1;align=left;verticalAlign=middle;spacingLeft=8;fontSize=13;fontColor=${INK};${r.underline ? 'fontStyle=4;' : ''}`));
    rows(attrs, head);
    if (ah && oh) s.d.child(box, 0, head + ah - 4, w, 8, '', `line;strokeWidth=1.5;fillColor=none;strokeColor=${INK};`);
    rows(ops, head + ah);
  }
  return { x, y, w, h, name };
}

/* 6. Associations of all classes. */

// A relation must be visible in the code, so that no line is invented.
function check(a, b, kind) {
  if (EXTERNAL[a] || EXTERNAL[b]) return;
  const mentions = (from, to) => {
    const [base, generic] = to.split('<');
    return new RegExp(generic ? `\\b${base}<` : `\\b${base}\\b(?!<)`).test(TYPES.get(from).source);
  };
  const ok = kind === 'gen' || kind === 'real'
    ? TYPES.get(a).bases.includes(b.replace('<T>', ''))
    : mentions(a, b) || ((kind === 'assoc' || kind === 'comp') && mentions(b, a));
  if (!ok) throw new Error(`No ${kind} between ${a} and ${b} in the code`);
}

const mx = (b) => b.x + b.w / 2;
const my = (b) => b.y + b.h / 2;

// Straight line between the facing sides of two boxes.
function facing(a, b) {
  if (b.x >= a.x + a.w) return [[a.x + a.w, my(a)], [b.x, my(b)]];
  if (a.x >= b.x + b.w) return [[a.x, my(a)], [b.x + b.w, my(b)]];
  if (b.y >= a.y + a.h) return [[mx(a), a.y + a.h], [mx(b), b.y]];
  return [[mx(a), a.y], [mx(b), b.y + b.h]];
}

// gen: inheritance. real: implements an interface. has: keeps a reference.
// uses: depends on. assoc: association. comp: composition (diamond at the owner).
const LINES = {
  gen: { end: 'triangle' },
  real: { end: 'triangle', dash: '7 5' },
  has: { end: 'open' },
  uses: { end: 'open', dash: '7 5' },
  assoc: {},
  comp: { start: 'diamond' },
};

// boxes: [name, x, y, width?]. relations: [kind, from, to, options?]
function associations(width, height, boxes, relations, note) {
  const s = new Svg(width, height);
  const at = new Map(boxes.map(([name, x, y, w = 220]) => [name, drawBox(s, x, y, w, name)]));
  relations.forEach(([kind, a, b, o = {}]) => {
    if (!at.has(a) || !at.has(b)) throw new Error(`No box for ${a} or ${b}`);
    check(a, b, kind);
    const points = o.points || facing(at.get(a), at.get(b));
    s.link(points, LINES[kind]);
    if (o.mult) {
      // Each multiplicity sits a little way along the line, beside it.
      const near = (p, q) => {
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
        return [p[0] + u[0] * 28 + Math.abs(u[1]) * 18, p[1] + u[1] * 28 - Math.abs(u[0]) * 11];
      };
      const first = o.multAt ? o.multAt[0] : near(points[0], points[1]);
      const last = o.multAt ? o.multAt[1] : near(points[points.length - 1], points[points.length - 2]);
      s.text(first[0], first[1], o.mult[0], { size: 13, bold: true, on: 'near' });
      s.text(last[0], last[1], o.mult[1], { size: 13, bold: true, on: 'near' });
    }
  });
  if (note) {
    s.rect(30, height - 70, width - 60, 46, { fill: '#fffbe6', attach: false });
    s.text(width / 2, height - 47, note, { size: 13 });
  }
  s.names = boxes.map(([name]) => name);
  return s;
}

const KEY = 'Solid arrow: keeps a reference. Dashed arrow: uses. Hollow triangle: inheritance (dashed: implements). Diamond: composition.';

const domain = () => associations(1590, 660, [
  ['IdentityUser', 40, 40, 200], ['ApplicationUser', 40, 190, 200], ['Customer', 40, 340, 200], ['Rental', 480, 340, 200],
  ['Car', 900, 340, 200], ['CarImage', 1320, 340, 200], ['Branch', 690, 90, 200], ['BranchName', 1100, 90, 200],
  ['UserLicense', 40, 500, 200], ['RentalStatus', 480, 500, 200], ['CarType', 750, 500, 190], ['Fuel', 960, 500, 190],
  ['Transmission', 1170, 500, 190], ['Status', 1380, 500, 180],
], [
  ['gen', 'ApplicationUser', 'IdentityUser'],
  ['assoc', 'ApplicationUser', 'Customer', { mult: ['1', '0..1'] }],
  ['assoc', 'Customer', 'Rental', { mult: ['1', '0..*'] }],
  ['assoc', 'Rental', 'Car', { mult: ['0..*', '1'] }],
  ['assoc', 'Branch', 'Rental', { mult: ['1', '0..*'], points: [[730, 146], [580, 340]], multAt: [[702, 160], [570, 322]] }],
  ['assoc', 'Branch', 'Car', { mult: ['1', '0..*'], points: [[850, 146], [1000, 340]], multAt: [[878, 160], [1012, 322]] }],
  ['comp', 'Car', 'CarImage', { mult: ['1', '1..8'] }],
  ['uses', 'Customer', 'UserLicense'], ['uses', 'Rental', 'RentalStatus'],
  ...[['CarType', 845], ['Fuel', 1055], ['Transmission', 1265], ['Status', 1470]]
    .map(([n, x]) => ['uses', 'Car', n, { points: [[1000, 396], [x, 500]] }]),
  ['uses', 'Branch', 'BranchName'],
], KEY);

const dataAccess = () => {
  const entities = ['ApplicationUser', 'Branch', 'Car', 'CarImage', 'Customer', 'Rental'];
  return associations(1530, 940, [
    ['IdentityDbContext<ApplicationUser>', 640, 40, 300], ['AppDbContext', 690, 230, 200],
    ...entities.map((n, i) => [n, 25 + i * 250, 430, 225]),
    ...entities.map((n, i) => [`${n}Configuration`, 20 + i * 250, 580, 238]),
    ['InitialCreate', 300, 40, 240], ['FixEnumsAndRentalFields', 300, 110, 240], ['AppDbContextModelSnapshot', 300, 180, 240],
    ['DataSeederExtension', 20, 230], ['AdminDataSeeder', 20, 320],
    ['AuthenticationExtensions', 1030, 230, 230], ['JwtTokenService', 1310, 230, 200],
    ['ImageServiceExtensions', 280, 730], ['IImageService', 660, 730], ['CloudflareImageService', 1060, 730, 240],
  ], [
    ['gen', 'AppDbContext', 'IdentityDbContext<ApplicationUser>'],
    // From the bottom of AppDbContext to the top of each entity, past no other box.
    ...entities.map((n, i) => ['has', 'AppDbContext', n, { points: [[790, 286], [i ? 137 + i * 250 : 170, 430]] }]),
    ...entities.map((n) => ['uses', `${n}Configuration`, n]),
    ...['InitialCreate', 'FixEnumsAndRentalFields', 'AppDbContextModelSnapshot'].map((n) => ['uses', n, 'AppDbContext']),
    ['uses', 'DataSeederExtension', 'AppDbContext'],
    ['uses', 'DataSeederExtension', 'AdminDataSeeder'],
    ['uses', 'AdminDataSeeder', 'ApplicationUser'],
    ['uses', 'AuthenticationExtensions', 'AppDbContext'],
    ['uses', 'AuthenticationExtensions', 'JwtTokenService'],
    ['uses', 'AuthenticationExtensions', 'ApplicationUser', { points: [[1100, 286], [1100, 405], [220, 405], [220, 430]] }],
    ['uses', 'ImageServiceExtensions', 'IImageService'],
    ['uses', 'ImageServiceExtensions', 'CloudflareImageService', { points: [[390, 786], [390, 830], [1180, 830], [1180, 786]] }],
    ['real', 'CloudflareImageService', 'IImageService'],
  ], 'AppDbContext applies all the configuration classes of the assembly in OnModelCreating.');
};

const requests = () => {
  const rows = [
    ['AdminController', null], ['AuthenticationController', null], ['CustomerController', null],
    ['CarController', 'IRentalRulesService'], ['RentalController', 'ICustomerRentalService'], ['BranchesController', null],
    ['AdminRentalController', 'IAdminRentalService'], ['AdminCarController', 'IAdminCarService'],
    ['AdminCustomerController', 'IAdminCustomerRepository'], ['PaymentController', 'IPaymentRepository'],
  ];
  const services = [
    ['JwtTokenService', 0], ['IImageService', 1], ['IRentalRulesService', 3], ['ICustomerRentalService', 4],
    ['IAdminRentalService', 6], ['IAdminCarService', 7], ['IAdminCustomerRepository', 8], ['IPaymentRepository', 9],
  ];
  const implementations = [
    ['CloudflareImageService', 'IImageService'], ['RentalRulesService', 'IRentalRulesService'], ['CustomerRentalService', 'ICustomerRentalService'],
    ['AdminRentalService', 'IAdminRentalService'], ['AdminCarService', 'IAdminCarService'],
    ['AdminCustomerRepository', 'IAdminCustomerRepository'], ['PaymentRepository', 'IPaymentRepository'],
  ];
  const y = (row) => 50 + row * 100;
  const row = Object.fromEntries(services);
  const has = (from, ...to) => to.map((t) => ['has', from, t]);
  return associations(1540, 1140, [
    ['UserManager<ApplicationUser>', 30, 170, 260], ['AppDbContext', 30, 450, 260],
    ...rows.map(([n], i) => [n, 420, y(i), 260]),
    ...services.map(([n, i]) => [n, 850, y(i), 260]),
    ...implementations.map(([n, of]) => [n, 1240, y(row[of]), 270]),
  ], [
    ...has('AdminController', 'UserManager<ApplicationUser>'),
    ...has('AuthenticationController', 'UserManager<ApplicationUser>', 'AppDbContext', 'JwtTokenService', 'IImageService'),
    ...has('CustomerController', 'UserManager<ApplicationUser>', 'AppDbContext', 'IImageService'),
    ...has('CarController', 'AppDbContext', 'IRentalRulesService'),
    ...has('RentalController', 'AppDbContext', 'IRentalRulesService', 'ICustomerRentalService'),
    ...has('BranchesController', 'AppDbContext'),
    ...rows.slice(6).map(([n, s]) => ['has', n, s]),
    ...implementations.map(([n, of]) => ['real', n, of]),
  ], KEY);
};

const services = () => associations(1450, 1060, [
  ['AppDbContext', 30, 430],
  ['JwtTokenService', 520, 40, 260], ['RentalRulesService', 520, 160, 260], ['CustomerRentalService', 520, 280, 260],
  ['AdminRentalService', 520, 400, 260], ['AdminRentalMapper', 520, 530, 260], ['AdminCarService', 520, 660, 260],
  ['AdminCustomerRepository', 520, 780, 260], ['PaymentRepository', 520, 900, 260],
  ['UserManager<ApplicationUser>', 1100, 40, 300], ['RefundCalculationResult', 1100, 160, 300], ['IRentalRulesService', 1100, 350, 300],
  ['ServiceResult<T>', 1100, 520, 300], ['ServiceResult', 1100, 660, 300], ['ServiceErrorType', 1100, 780, 300], ['IImageService', 1100, 890, 300],
], [
  ['has', 'JwtTokenService', 'UserManager<ApplicationUser>'],
  ...['RentalRulesService', 'CustomerRentalService', 'AdminRentalService', 'AdminCarService', 'AdminCustomerRepository', 'PaymentRepository']
    .map((n) => ['has', n, 'AppDbContext']),
  ['uses', 'RentalRulesService', 'RefundCalculationResult'],
  ['has', 'CustomerRentalService', 'IRentalRulesService'],
  ['uses', 'CustomerRentalService', 'ServiceResult<T>'],
  ['has', 'AdminRentalService', 'IRentalRulesService'],
  ['has', 'AdminRentalService', 'AdminRentalMapper'],
  ['has', 'AdminRentalMapper', 'IRentalRulesService'],
  ['uses', 'AdminCarService', 'ServiceResult<T>'],
  ['uses', 'AdminCarService', 'ServiceResult'],
  ['has', 'AdminCarService', 'IImageService'],
  ['gen', 'ServiceResult<T>', 'ServiceResult'],
  ['has', 'ServiceResult', 'ServiceErrorType'],
], KEY);

const accountDtos = () => {
  const dto = [
    ['RegisterRequestDto', 40], ['LoginRequestDto', 110], ['ChangePasswordRequestDto', 200], ['UpdateProfileRequestDto', 270],
    ['UpdateLicenseRequestDto', 340], ['UserProfileDto', 410], ['AdminProfileDto', 500], ['UpdateAdminProfileRequestDto', 570],
    ['VerifyLicenseDto', 660], ['AdminCustomerListDto', 750], ['AdminCustomerDetailsDto', 840], ['BranchDto', 940],
  ];
  const users = {
    AuthenticationController: [75, ['RegisterRequestDto', 'LoginRequestDto']],
    CustomerController: [305, ['ChangePasswordRequestDto', 'UpdateProfileRequestDto', 'UpdateLicenseRequestDto', 'UserProfileDto']],
    AdminController: [535, ['AdminProfileDto', 'UpdateAdminProfileRequestDto']],
    AdminCustomerController: [660, ['VerifyLicenseDto']],
    IAdminCustomerRepository: [795, ['AdminCustomerListDto', 'AdminCustomerDetailsDto']],
    BranchesController: [940, ['BranchDto']],
  };
  return associations(1460, 1100, [
    ...Object.entries(users).map(([n, [y]]) => [n, 30, y, 260]),
    ...dto.map(([n, y]) => [n, 450, y, 270]),
    ['CustomerRentalHistoryDto', 840, 840, 240], ['CustomerRentalCarDto', 1200, 840, 230],
  ], [
    ...Object.entries(users).flatMap(([n, [, list]]) => list.map((d) => ['uses', n, d])),
    ['comp', 'AdminCustomerDetailsDto', 'CustomerRentalHistoryDto', { mult: ['1', '0..*'] }],
    ['comp', 'CustomerRentalHistoryDto', 'CustomerRentalCarDto', { mult: ['1', '1'] }],
  ], KEY);
};

const carRentalDtos = () => associations(1540, 1190, [
  ['CarController', 30, 130], ['AdminCarController', 30, 420], ['RentalController', 30, 655], ['AdminRentalController', 30, 825],
  ['CarFilterQueryDto', 420, 40, 250], ['CarListItemDto', 420, 130, 250], ['CarDetailsDto', 420, 220, 250],
  ['AddCarRequestDto', 420, 330, 250], ['EditCarRequestDto', 420, 420, 250], ['AdminCarDto', 420, 510, 250],
  ['CreateRentalRequestDto', 420, 620, 250], ['RentalRequestResponseDto', 420, 690, 250],
  ['RejectRentalDto', 420, 780, 250], ['AdminRentalDto', 420, 870, 250],
  ['BookedRangeDto', 840, 300], ['AdminCarImageDto', 840, 580], ['RentedCarDto', 840, 960], ['RentingCustomerDto', 840, 1040],
  ['CarMapper', 1280, 220], ['Car', 1280, 400], ['RentalMapper', 1280, 690], ['Rental', 1280, 780], ['AdminRentalMapper', 1280, 870],
], [
  ...['CarFilterQueryDto', 'CarListItemDto', 'CarDetailsDto'].map((d) => ['uses', 'CarController', d]),
  ...['AddCarRequestDto', 'EditCarRequestDto', 'AdminCarDto'].map((d) => ['uses', 'AdminCarController', d]),
  ...['CreateRentalRequestDto', 'RentalRequestResponseDto'].map((d) => ['uses', 'RentalController', d]),
  ...['RejectRentalDto', 'AdminRentalDto'].map((d) => ['uses', 'AdminRentalController', d]),
  ['gen', 'EditCarRequestDto', 'AddCarRequestDto'],
  // Explicit points keep diamonds, arrow heads and boxes apart.
  ['comp', 'CarDetailsDto', 'BookedRangeDto', { mult: ['1', '0..*'], points: [[670, 262], [840, 328]] }],
  ['comp', 'AdminCarDto', 'AdminCarImageDto', { mult: ['1', '1..8'], points: [[670, 552], [840, 608]] }],
  ['comp', 'AdminRentalDto', 'RentedCarDto', { mult: ['1', '1'], points: [[620, 926], [620, 988], [840, 988]] }],
  ['comp', 'AdminRentalDto', 'RentingCustomerDto', { mult: ['1', '1'], points: [[520, 926], [520, 1068], [840, 1068]] }],
  ['uses', 'CarMapper', 'CarListItemDto'],
  ['uses', 'CarMapper', 'CarDetailsDto', { points: [[1280, 248], [670, 236]] }],
  ['uses', 'CarMapper', 'AdminCarDto', { points: [[1280, 260], [1180, 524], [670, 524]] }],
  ['uses', 'CarMapper', 'Car'],
  ['uses', 'RentalMapper', 'RentalRequestResponseDto'],
  ['uses', 'RentalMapper', 'Rental'],
  ['uses', 'AdminRentalMapper', 'AdminRentalDto'],
  ['uses', 'AdminRentalMapper', 'Rental'],
], KEY);

const PARTS = [
  ['6a-class-associations-domain', '6. Class associations: domain classes', domain],
  ['6b-class-associations-data-and-startup', '6. Class associations: data access, startup and migrations', dataAccess],
  ['6c-class-associations-controllers', '6. Class associations: controllers, services and repositories', requests],
  ['6d-class-associations-services', '6. Class associations: what services and repositories depend on', services],
  ['6e-class-associations-account-dtos', '6. Class associations: account and customer data objects', accountDtos],
  ['6f-class-associations-car-rental-dtos', '6. Class associations: car and rental data objects', carRentalDtos],
];

function allCovered(drawn, what) {
  const missing = [...TYPES.keys()].filter((n) => !drawn.has(n));
  if (missing.length) throw new Error(`${what}: missing ${missing.join(', ')}`);
}

function associationSheets() {
  const built = PARTS.map(([file, title, make]) => [file, title, make()]);
  allCovered(new Set(built.flatMap(([, , s]) => s.names)), 'Class associations');
  return built.map(([file, title, s]) => [file, title, () => s]);
}

/* 7. Class models. */

const COLUMN = 520;
const SHEET = 1500;

// UML shows what an operation gives back; the .NET task and HTTP wrappers are left out.
function returnType(text) {
  if (text === 'Task') return 'void';
  const wrapped = text.match(/^(?:Task|ActionResult)<(.*)>$/);
  return wrapped ? returnType(wrapped[1]) : text;
}

// Breaks a long line after a comma or before a colon; later lines are indented.
function wrap(text, underline) {
  const rows = [];
  let rest = text;
  for (;;) {
    const indent = rows.length ? 22 : 0;
    const max = Math.floor((COLUMN - 20 - indent) / 6.5);
    if (rest.length <= max) break;
    const part = rest.slice(0, max + 1);
    let cut = Math.max(part.lastIndexOf(', ') + 1, part.lastIndexOf(' : '), part.lastIndexOf('(') + 1);
    if (cut < 20) cut = part.lastIndexOf(' ');
    rows.push({ text: rest.slice(0, cut).trimEnd(), indent, underline });
    rest = rest.slice(cut).trimStart();
  }
  rows.push({ text: rest, indent: rows.length ? 22 : 0, underline });
  return rows;
}

function model(name) {
  if (name === 'IdentityUser') {
    return { name, attrs: ['+ Id : string', '+ UserName : string', '+ Email : string', '+ PhoneNumber : string', '+ PasswordHash : string'].flatMap((t) => wrap(t)), ops: [] };
  }
  const t = TYPES.get(name);
  const attrs = t.attributes.flatMap((a) => wrap(t.kind === 'enum' ? a.name : `${a.vis} ${a.name} : ${a.type}`, a.isStatic));
  const ops = t.operations.flatMap((o) => {
    const params = o.params.map((p) => `${p.name} : ${p.type}`).join(', ');
    return wrap(`${o.vis} ${o.name}(${params})${o.isConstructor ? '' : ` : ${returnType(o.returns)}`}`, o.isStatic);
  });
  return { name, attrs, ops };
}

const folder = (...names) => [...TYPES.values()].filter((t) => names.includes(t.folder)).map((t) => t.name);

function groups() {
  const list = [
    ['Domain classes', ['IdentityUser', 'ApplicationUser', 'Customer', 'Branch', 'Car', 'CarImage', 'Rental']],
    ['Enumerations', [...folder('Enums'), 'ServiceErrorType']],
    ['Data access and configuration', ['AppDbContext', ...folder('Configurations')]],
    ['Controllers', folder('Controllers').filter((n) => n !== 'BranchDto')],
    ['Services and repositories', [
      'IImageService', 'CloudflareImageService', 'IRentalRulesService', 'RentalRulesService', 'RefundCalculationResult',
      'ICustomerRentalService', 'CustomerRentalService', 'IAdminRentalService', 'AdminRentalService', 'IAdminCarService', 'AdminCarService',
      'IAdminCustomerRepository', 'AdminCustomerRepository', 'IPaymentRepository', 'PaymentRepository', 'JwtTokenService',
      'ServiceResult', 'ServiceResult<T>',
    ]],
    ['Data transfer objects and mappers', [...folder('Dtos'), 'BranchDto']],
    ['Startup, seeding and migrations', folder('Extensions', 'DataSeeders', 'Migrations')],
  ];
  allCovered(new Set(list.flatMap(([, names]) => names)), 'Class models');
  return list;
}

// Fills two columns per sheet, in group order.
function modelPages() {
  const pages = [];
  let column = 1;
  let y = SHEET;
  const next = () => {
    if (column === 0) column = 1;
    else { pages.push([]); column = 0; }
    y = 20;
  };
  groups().forEach(([title, names]) => {
    names.map(model).forEach((m, i) => {
      const head = stereotype(m.name) ? 46 : 32;
      const h = Math.max(head + (m.attrs.length ? m.attrs.length * ROW + 10 : 0) + (m.ops.length ? m.ops.length * ROW + 10 : 0), 56);
      const heading = i === 0 ? 32 : 0;
      if (y + heading + h > SHEET) next();
      const x = 20 + column * (COLUMN + 20);
      if (heading) pages[pages.length - 1].push({ title, x, y });
      pages[pages.length - 1].push({ ...m, x, y: y + heading });
      y += heading + h + 18;
    });
  });
  return pages;
}

function modelSheets() {
  const pages = modelPages();
  return pages.map((items, i) => [`7-class-models-sheet-${i + 1}`, `7. Class models: sheet ${i + 1} of ${pages.length}`, () => {
    const s = new Svg(2 * COLUMN + 60, SHEET + 20);
    items.forEach((item) => {
      if (item.title) s.text(item.x, item.y + 14, item.title, { size: 17, bold: true, anchor: 'start' });
      else drawBox(s, item.x, item.y, COLUMN, item.name, item.attrs, item.ops);
    });
    return s;
  }]);
}

module.exports = { associationSheets, modelSheets, classCount: TYPES.size };
