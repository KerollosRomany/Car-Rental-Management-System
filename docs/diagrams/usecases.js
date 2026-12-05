// Requirements 1 to 3: the use case diagram, one diagram per use case, and the
// tabular descriptions. All three are made from the same lists below.
'use strict';
const drawio = require('./drawio');
const { INK, FILL, esc, shapeStyle, Svg, along } = require('./svg');

const ACTORS = { V: 'Visitor', C: 'Customer', S: 'Staff (Admin)', R: '«service»\nCloudflare R2' };

// In the order of their numbers (UC-01, UC-02, ...). `who` lists the primary actors.
const USE_CASES = [
  {
    id: 'search', name: 'Search and filter cars', who: 'VC',
    actors: 'Visitor, Customer',
    description: 'A user lists the cars and narrows the list by branch, rental dates, category, fuel, transmission, seats, maximum daily rate and a text search. The list can be sorted by price.',
    data: 'Filter values. For each car: brand, model, year, colour, seats, luggage, daily rate, description, features, status, fuel, transmission, category, branch and photos.',
    stimulus: 'The user opens the car list or changes a filter.',
    response: 'The list of matching cars. With a date range, only cars that are free for those dates are listed.',
    comments: 'No login needed. Without a date range, only cars with status Available are listed.',
  },
  {
    id: 'details', name: 'View car details and booked dates', label: 'View car details\nand booked dates', who: 'VC',
    actors: 'Visitor, Customer',
    description: 'The user opens one car to see its details, photos, features and the date ranges that are already booked.',
    data: 'Car id. Car details, branch, features, photos and booked date ranges.',
    stimulus: 'The user selects a car.',
    response: 'The car page, with a date picker that shows the booked dates.',
    comments: 'No login needed. Pending, Approved and Active rentals block dates. An unknown car gives 404 Not Found.',
  },
  {
    id: 'register', name: 'Register', who: 'V',
    actors: 'Visitor; Cloudflare R2 (secondary)',
    description: 'A visitor creates a customer account.',
    data: 'Name, email, phone, password, license expiry date and license photo.',
    stimulus: 'The visitor submits the registration form.',
    response: 'An account with the Customer role is created and the site logs the new customer in. A used email gives 409 Conflict. Invalid data or an invalid photo gives 400 Bad Request.',
    comments: 'The password needs at least 8 characters. The license state starts as Pending, or Expired if the date has passed. If a step fails, the account and the stored photo are removed.',
  },
  {
    id: 'login', name: 'Log in / log out', who: 'C',
    actors: 'Customer',
    description: 'A customer signs in with email and password, and signs out when finished.',
    data: 'Email and password. Access token (JWT) and role.',
    stimulus: 'The customer submits the login form or chooses Log out.',
    response: 'Login: a token and the role are returned and kept in the browser. Log out: the token is removed from the browser.',
    comments: 'A wrong email or password gives 401 Unauthorized. A staff account is refused on the customer login page. Log out happens in the browser only.',
  },
  {
    id: 'profile', name: 'Manage own profile', who: 'C',
    actors: 'Customer',
    description: 'The customer views the profile and changes name, email and phone.',
    data: 'Name, email, phone, join date, number of rentals taken, license expiry, license state and license photo.',
    stimulus: 'The customer opens the profile page or saves changes.',
    response: 'The current or updated profile.',
    comments: 'Login needed. A new email must not belong to another account (409 Conflict). Rentals taken counts Approved, Active and Completed rentals.',
  },
  {
    id: 'password', name: 'Change password', who: 'C',
    actors: 'Customer',
    description: 'The customer replaces the account password.',
    data: 'Current password and new password.',
    stimulus: 'The customer submits the password form.',
    response: 'The password is changed (204 No Content), or an error is shown.',
    comments: 'Login needed. The new password needs at least 8 characters and must differ from the current one.',
  },
  {
    id: 'license', name: 'Update driving license', who: 'C',
    actors: 'Customer; Cloudflare R2 (secondary)',
    description: 'The customer sets a new license expiry date and can send a new license photo.',
    data: 'License expiry date and an optional license photo.',
    stimulus: 'The customer submits the license form.',
    response: 'The license is updated. When a new photo is sent, the old photo is deleted.',
    comments: 'Login needed. The license state returns to Pending (or Expired), so staff can verify it again.',
  },
  {
    id: 'request', name: 'Request rental', who: 'C',
    actors: 'Customer',
    description: 'The customer asks to rent a car from a pick-up date to a return date. The car\'s branch is the pick-up place.',
    data: 'Car id, pick-up date and return date. Total amount, paid amount, number of days and rental reference.',
    stimulus: 'The customer chooses dates on the car page and sends the request.',
    response: 'A rental with status Pending (201 Created), or a message that says why the request failed.',
    comments: 'Login needed. The return date must be after the pick-up date, the pick-up date must not be in the past, the license must be valid until the return date, the car must not be in maintenance and the dates must be free (409 Conflict if booked).',
  },
  {
    id: 'cancel', name: 'Cancel rental', who: 'C',
    actors: 'Customer',
    description: 'The customer cancels one of their own rentals before the car is collected.',
    data: 'Rental id. New status and refunded amount.',
    stimulus: 'The customer chooses Cancel on a rental.',
    response: 'A Pending rental becomes Cancelled with a full refund. An Approved rental becomes Refused with 90% refunded.',
    comments: 'Login needed. Only Pending or Approved rentals can be cancelled (409 Conflict). Another customer\'s rental gives 404 Not Found.',
  },
  {
    id: 'mine', name: 'View my rentals', who: 'C',
    actors: 'Customer',
    description: 'The customer sees all their rentals and the state of each one.',
    data: 'Reference, car, branch, dates, days, total, paid, refunded, status, creation date and rejection reason.',
    stimulus: 'The customer opens My rentals.',
    response: 'The list of rentals, newest first.',
    comments: 'Login needed.',
  },
  {
    id: 'slogin', name: 'Staff log in / log out', who: 'S',
    actors: 'Staff (Admin)',
    description: 'A staff member signs in to the staff console and signs out when finished.',
    data: 'Email and password. Access token (JWT) and role.',
    stimulus: 'The staff member submits the staff login form or chooses Log out.',
    response: 'The staff console opens, or the token is removed on log out.',
    comments: 'The account must have the Admin role. The first admin account is created from the configuration when the server starts. Wrong credentials give 401 Unauthorized.',
  },
  {
    id: 'dash', name: 'View dashboard', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff see the key figures of the business.',
    data: 'Cars by status, waiting requests, active rentals, revenue of the last 30 days, rentals per month, cars by type and cars due back.',
    stimulus: 'Staff open the dashboard.',
    response: 'Figures, two charts, the waiting requests and the cars due back.',
    comments: 'Needs the Admin role. The browser builds the figures from the fleet, rental, customer and payment lists. Requests can be approved or rejected and returns recorded from this page.',
  },
  {
    id: 'addcar', name: 'Add car', who: 'S',
    actors: 'Staff (Admin); Cloudflare R2 (secondary)',
    description: 'Staff add a car to the fleet with its photos.',
    data: 'Brand, model, year, type, transmission, fuel, seats, luggage, daily rate, plate number, colour, status, branch, description, features and 1 to 8 photos.',
    stimulus: 'Staff submit the new car form.',
    response: 'The car is saved and shown in the fleet, or the errors are shown.',
    comments: 'Needs the Admin role. The status can be Available or Maintenance. The plate number must be unique (409 Conflict). The year is from 2000 to next year. If saving fails, the stored photos are deleted.',
  },
  {
    id: 'editcar', name: 'Edit car / set maintenance', label: 'Edit car / set\nmaintenance', who: 'S',
    actors: 'Staff (Admin); Cloudflare R2 (secondary)',
    description: 'Staff change a car\'s details, photos or status.',
    data: 'The car fields, the ids of the photos to keep and any new photos.',
    stimulus: 'Staff submit the edit form.',
    response: 'The updated car. Removed photos are deleted.',
    comments: 'Needs the Admin role. A car out on rent keeps the status Rented. A car with upcoming Pending or Approved bookings cannot go to maintenance (409 Conflict). The car keeps 1 to 8 photos.',
  },
  {
    id: 'delcar', name: 'Delete car', who: 'S',
    actors: 'Staff (Admin); Cloudflare R2 (secondary)',
    description: 'Staff remove a car that has never been rented.',
    data: 'Car id.',
    stimulus: 'Staff confirm Delete on a car.',
    response: 'The car, its image records and its stored photos are deleted.',
    comments: 'Needs the Admin role. A car with rental history cannot be deleted (409 Conflict); set it to Maintenance instead. An unknown car gives 404 Not Found.',
  },
  {
    id: 'customers', name: 'View customers', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff list the customers and open one to see the details, license photo and rental history.',
    data: 'Name, email, phone, license expiry, verification state, license photo, join date, rental count and rental history.',
    stimulus: 'Staff open the customers page or select a customer.',
    response: 'The customer list or the details of one customer.',
    comments: 'Needs the Admin role. An unknown customer gives 404 Not Found.',
  },
  {
    id: 'verify', name: 'Verify license', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff check a customer\'s license photo and mark the license as verified or not.',
    data: 'Customer id and the decision (verified or not).',
    stimulus: 'Staff choose Verify or remove the verification.',
    response: 'The license state becomes Verified, or returns to Pending (Expired if the date has passed).',
    comments: 'Needs the Admin role. The system does not block a rental request or a key hand-over because of the verification state.',
  },
  {
    id: 'approve', name: 'Approve request', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff accept a waiting rental request.',
    data: 'Rental id.',
    stimulus: 'Staff choose Approve on a request.',
    response: 'The rental status becomes Approved.',
    comments: 'Needs the Admin role. Only Pending requests can be approved, and the car must still be free (400 Bad Request). An unknown rental gives 404 Not Found.',
  },
  {
    id: 'reject', name: 'Reject request', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff refuse a waiting rental request and give a reason.',
    data: 'Rental id and rejection note.',
    stimulus: 'Staff choose Reject and enter the note.',
    response: 'The status becomes Rejected, the reason is saved and the full amount is refunded.',
    comments: 'Needs the Admin role. Only Pending requests can be rejected.',
  },
  {
    id: 'keys', name: 'Hand over keys', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff give the car to the customer at pick-up.',
    data: 'Rental id.',
    stimulus: 'Staff choose Hand over keys.',
    response: 'The rental becomes Active, the car becomes Rented and the start date is set to the hand-over time.',
    comments: 'Needs the Admin role. Only Approved rentals, on or after the start date, and not while the car is in maintenance.',
  },
  {
    id: 'ret', name: 'Record return', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff record that the customer brought the car back.',
    data: 'Rental id.',
    stimulus: 'Staff choose Record return.',
    response: 'The rental becomes Completed and the car becomes Available.',
    comments: 'Needs the Admin role. Only Active rentals can be returned.',
  },
  {
    id: 'payments', name: 'View payments', who: 'S',
    actors: 'Staff (Admin)',
    description: 'Staff see the money paid, refunded and kept for each rental.',
    data: 'Rental reference, date, customer, car, paid, refunded and kept amounts, payment state and rental status.',
    stimulus: 'Staff open the payments page.',
    response: 'The list of payments, newest first, marked paid, partial or refunded.',
    comments: 'Needs the Admin role. Only rentals with a paid amount are listed.',
  },
  {
    id: 'sprofile', name: 'Manage staff profile', who: 'S',
    actors: 'Staff (Admin)',
    description: 'A staff member views and changes their own name, email and phone.',
    data: 'Full name, email and phone.',
    stimulus: 'The staff member opens the profile page or saves changes.',
    response: 'The current or updated profile.',
    comments: 'Needs the Admin role. A new email must not belong to another account (409 Conflict). The staff console has no password change.',
  },
  {
    id: 'upload', name: 'Upload photo', who: '',
    actors: 'Visitor, Customer or Staff (through the base use case); Cloudflare R2 (secondary)',
    description: 'The system checks an image file and stores it in Cloudflare R2.',
    data: 'Image file and folder name (licenses or cars). Public URL of the stored image.',
    stimulus: 'A use case that carries a photo is submitted.',
    response: 'The URL of the stored photo, or an error.',
    comments: 'At most 5 MB. Only jpg, jpeg, png or webp, and the content must match the file extension.',
  },
  {
    id: 'avail', name: 'Check car availability', who: '',
    actors: 'Visitor, Customer or Staff (through the base use case)',
    description: 'The system checks that a car is free for a range of dates.',
    data: 'Car id, start date, end date and, on approval, the rental to leave out.',
    stimulus: 'A search with dates, a rental request or an approval.',
    response: 'Free or not free.',
    comments: 'A car in maintenance is never free. Pending, Approved and Active rentals block their dates. The return day is free for a new pick-up.',
  },
  {
    id: 'price', name: 'Calculate total price', who: '',
    actors: 'Customer (through Request rental)',
    description: 'The system calculates the price of a rental.',
    data: 'Daily rate, start date and end date. Number of days and total.',
    stimulus: 'A rental request passes its checks.',
    response: 'Total = daily rate × number of days, rounded to 2 decimals.',
    comments: 'A rental counts at least one day.',
  },
  {
    id: 'pay', name: 'Take payment', who: '',
    actors: 'Customer (through Request rental)',
    description: 'The system records the total as paid when the rental request is saved.',
    data: 'Total amount and paid amount.',
    stimulus: 'A rental request is saved.',
    response: 'The paid amount equals the total.',
    comments: 'The payment is simulated: no payment gateway is connected.',
  },
  {
    id: 'refund', name: 'Refund payment', who: '',
    actors: 'Customer or Staff (through the base use case)',
    description: 'The system records the money to give back for a rental that does not go ahead.',
    data: 'Paid amount and rental status. Refunded amount.',
    stimulus: 'A rental is cancelled or rejected.',
    response: '100% for a rejected request or a cancelled Pending request, 90% for a cancelled Approved rental.',
    comments: 'The refund is recorded only, because the payment is simulated.',
  },
  {
    id: 'fee', name: 'Keep 10% cancellation fee', label: 'Keep 10%\ncancellation fee', who: '',
    actors: 'Customer (through Cancel rental)',
    description: 'The system keeps part of the payment when an approved rental is cancelled.',
    data: 'Paid amount, fee and refund amount.',
    stimulus: 'The customer cancels a rental that staff already approved.',
    response: '10% is kept, 90% is refunded and the status becomes Refused.',
    comments: 'Does not apply to a request that is still Pending.',
  },
];

// include: from the base use case to the included one.
// extend: from the extension to the use case it extends, with its condition.
const RELATIONS = [
  { type: 'include', from: 'register', to: 'upload', t: 0.5 },
  { type: 'extend', from: 'upload', to: 'license', when: '[new photo]', t: 0.45 },
  { type: 'include', from: 'addcar', to: 'upload', t: 0.5 },
  { type: 'extend', from: 'upload', to: 'editcar', when: '[new photos]', t: 0.5 },
  { type: 'extend', from: 'avail', to: 'search', when: '[dates given]', t: 0.5 },
  { type: 'include', from: 'request', to: 'avail', t: 0.55 },
  { type: 'include', from: 'request', to: 'price', t: 0.62 },
  { type: 'include', from: 'request', to: 'pay', t: 0.55 },
  { type: 'include', from: 'approve', to: 'avail', t: 0.5 },
  { type: 'include', from: 'reject', to: 'refund', t: 0.35 },
  { type: 'include', from: 'cancel', to: 'refund', t: 0.5 },
  { type: 'extend', from: 'fee', to: 'cancel', when: '[already approved]', t: 0.45 },
];

// Use cases that call Cloudflare R2 themselves.
const USES_STORAGE = ['upload', 'delcar'];

const byId = Object.fromEntries(USE_CASES.map((u, i) => [u.id, { ...u, label: u.label || u.name, code: `UC-${String(i + 1).padStart(2, '0')}` }]));
const stereotype = (r) => (r.type === 'include' ? '«include»' : `«extend»\n${r.when}`);

// Shapes shared by the full diagram and the one-per-use-case diagrams.
function useCaseKit(s) {
  const RX = 114;
  const RY = 34;
  const uc = {};
  const add = (id, x, y) => { uc[id] = [x, y]; s.ellipse(x, y, RX, RY, { fill: FILL }); s.text(x, y, byId[id].label, { size: 14 }); };

  const actor = (x, y, label) => {
    s.quiet(() => {
      s.ellipse(x, y - 36, 12, 12);
      s.line(x, y - 24, x, y + 10);
      s.line(x - 22, y - 10, x + 22, y - 10);
      s.line(x, y + 10, x - 17, y + 40);
      s.line(x, y + 10, x + 17, y + 40);
      // A two-line label moves down so that it stays clear of the legs.
      s.text(x, y + 58 + (label.split('\n').length - 1) * 10, label, { size: 15, bold: true });
    });
    return s.d.vertex({ x: x - 22, y: y - 48, w: 44, h: 88, value: drawio.html(label), style: `shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;fontSize=15;fontStyle=1;${shapeStyle({})}`, merge: false });
  };

  // Point where a line towards `to` leaves the ellipse of use case `id`.
  const edge = (id, to) => {
    const [cx, cy] = uc[id];
    const dx = to[0] - cx;
    const dy = to[1] - cy;
    const t = 1 / Math.hypot(dx / RX, dy / RY);
    return [cx + dx * t, cy + dy * t];
  };
  // Association from an actor's hand to the near side of each use case.
  const assoc = (from, ids) => ids.forEach((id) => {
    const [cx, cy] = uc[id];
    s.line(from[0], from[1], cx + (from[0] < cx ? -RX : RX), cy);
  });
  // `route` bends the line: `via` are the corner points, `at` places the label.
  const dependency = (r, t = r.t, route = null) => {
    const via = route ? route.via : [];
    const a = edge(r.from, via[0] || uc[r.to]);
    const b = edge(r.to, via[via.length - 1] || uc[r.from]);
    s.link([a, ...via, b], { dash: '7 5', end: 'open' });
    const m = route ? route.at : along(a, b, t);
    s.label(m[0], m[1], stereotype(r), { size: 12, on: true });
  };
  return { RX, RY, uc, add, actor, assoc, dependency };
}

/* 1. All use cases in one diagram. */
function useCaseDiagram() {
  const s = new Svg(1710, 1470);
  const { RY, uc, add, actor, assoc, dependency } = useCaseKit(s);
  s.rect(250, 120, 1140, 1320, { sw: 2, attach: false });
  s.text(560, 150, 'Wayfare Car Rental Management System', { size: 18, bold: true });

  const column = (x, rows) => rows.forEach(([id, y]) => add(id, x, y));
  column(520, [['search', 220], ['details', 315], ['register', 410], ['login', 520], ['profile', 615], ['password', 710], ['license', 805], ['request', 940], ['cancel', 1100], ['mine', 1220]]);
  column(880, [['upload', 410], ['avail', 870], ['price', 955], ['pay', 1040], ['refund', 1135], ['fee', 1260]]);
  column(1230, [['slogin', 220], ['dash', 315], ['addcar', 410], ['editcar', 505], ['delcar', 600], ['customers', 695], ['verify', 790], ['approve', 885], ['reject', 980], ['keys', 1075], ['ret', 1170], ['payments', 1265], ['sprofile', 1360]]);

  const visitor = actor(110, 300, ACTORS.V);
  const customer = actor(110, 860, ACTORS.C);
  actor(1620, 790, ACTORS.S);
  const storage = actor(880, 55, '');
  s.quiet(() => s.text(845, 45, ACTORS.R, { size: 14, bold: true, anchor: 'end' }));
  storage.value = drawio.html(ACTORS.R);
  storage.style += 'labelPosition=left;verticalLabelPosition=middle;align=right;verticalAlign=middle;fontSize=14;';

  // Customer is a specialised Visitor.
  s.link([[110, 810], [110, 378]], { end: 'triangle', from: customer, to: visitor });

  assoc([134, 292], ['search', 'details', 'register']);
  assoc([134, 852], ['login', 'profile', 'password', 'license', 'request', 'cancel', 'mine']);
  assoc([1598, 780], USE_CASES.filter((u) => u.who === 'S').map((u) => u.id));
  s.line(880, 97, 880, uc.upload[1] - RY);
  s.link([[902, 45], [1105, 45], [1105, uc.delcar[1]], [1116, uc.delcar[1]]]);

  // Two relations span many rows, so they run through the gap between columns.
  const routes = {
    'avail>search': { via: [[655, 835], [655, 240]], at: [655, 567] },
    'upload>license': { via: [[745, 475], [745, uc.license[1]]], at: [745, 640] },
  };
  RELATIONS.forEach((r) => dependency(r, r.t, routes[`${r.from}>${r.to}`]));

  s.rect(330, 1355, 640, 70, { fill: '#fffbe6', attach: false });
  s.text(650, 1390, 'Note: every customer and staff use case, except browsing, registering\nand logging in, needs the actor to be logged in.', { size: 13 });
  return s;
}

/* 2. One diagram for each use case, several framed diagrams per sheet. */

const WIDTH = 1100;
const SHEET = 1480;

// A diagram of one use case that an actor starts.
function primaryFrame(u) {
  const out = RELATIONS.filter((r) => r.from === u.id || r.to === u.id)
    .map((r) => ({ r, other: r.from === u.id ? r.to : r.from }));
  const storage = USES_STORAGE.includes(u.id) || out.some((o) => o.other === 'upload');
  const height = Math.max(60 + out.length * 96, u.who.length * 136 + 50, storage ? 200 : 180);
  return {
    height,
    draw(s, kit, top) {
      const { RX, uc, add, actor, assoc, dependency } = kit;
      const middle = top + 36 + (height - 36) / 2;
      add(u.id, 400, middle);
      out.forEach((o, i) => add(o.other, 760, middle + (i - (out.length - 1) / 2) * 96));
      [...u.who].forEach((a, i) => {
        const y = middle - 10 + (i - (u.who.length - 1) / 2) * 136;
        actor(100, y, ACTORS[a]);
        assoc([124, y - 8], [u.id]);
      });
      out.forEach((o) => dependency(o.r, 0.5));
      if (storage) {
        const target = out.some((o) => o.other === 'upload') ? 'upload' : u.id;
        const [x, y] = uc[target];
        const at = target === u.id ? 760 : 1010;
        actor(at, y - 10, ACTORS.R);
        s.line(x + RX, y, at - 22, y - 18);
      }
    },
  };
}

// A diagram of an included or extending use case, with the use cases that lead to it.
function supportFrame(u) {
  const relations = RELATIONS.filter((r) => (r.type === 'include' ? r.to : r.from) === u.id);
  const bases = relations.map((r) => ({ r, id: r.type === 'include' ? r.from : r.to }));
  const height = Math.max(60 + bases.length * 140, 200);
  return {
    height,
    draw(s, kit, top) {
      const { RX, uc, add, actor, assoc, dependency } = kit;
      const middle = top + 36 + (height - 36) / 2;
      bases.forEach((b, i) => add(b.id, 360, middle + (i - (bases.length - 1) / 2) * 140));
      add(u.id, 770, middle);
      // One figure per actor, level with the middle of its use cases.
      [...new Set(bases.map((b) => byId[b.id].who[0]))].forEach((a) => {
        const own = bases.filter((b) => byId[b.id].who[0] === a);
        const y = own.reduce((sum, b) => sum + uc[b.id][1], 0) / own.length - 10;
        actor(80, y, ACTORS[a]);
        assoc([104, y - 8], own.map((b) => b.id));
      });
      bases.forEach((b) => dependency(b.r, 0.5));
      if (USES_STORAGE.includes(u.id)) {
        actor(1010, middle - 10, ACTORS.R);
        s.line(uc[u.id][0] + RX, middle, 988, middle - 18);
      }
    },
  };
}

// Puts the frames on sheets, in number order.
function sheets() {
  const out = [];
  let page = null;
  USE_CASES.forEach((entry) => {
    const u = byId[entry.id];
    const frame = { u, ...(u.who ? primaryFrame(u) : supportFrame(u)) };
    if (!page || page.height + frame.height > SHEET) out.push(page = { frames: [], height: 20 });
    page.frames.push({ ...frame, top: page.height });
    page.height += frame.height + 16;
  });
  return out;
}

function drawSheet(page) {
  const s = new Svg(WIDTH, page.height + 4);
  page.frames.forEach((f) => {
    s.rect(20, f.top, WIDTH - 40, f.height, { stroke: '#7b8794', sw: 1.2, attach: false });
    s.text(34, f.top + 22, `${f.u.code}  ${f.u.name}`, { size: 16, bold: true, anchor: 'start' });
    // A new kit for each frame, because a use case can appear in several frames.
    f.draw(s, useCaseKit(s), f.top);
  });
  return s;
}

// [file, title, make] for the sheets of requirement 2.
function useCaseSheets() {
  return sheets().map((page, i) => {
    const first = page.frames[0].u.code;
    const last = page.frames[page.frames.length - 1].u.code;
    return [`2-use-case-sheet-${i + 1}`, `2. Use case diagrams: ${first} to ${last}`, () => drawSheet(page)];
  });
}

/* 3. Tabular descriptions. */

// Names of the related use cases, added to the comments of each table.
function relationText(id) {
  const name = (other) => `${byId[other].code} ${byId[other].name}`;
  const list = (items) => [...new Set(items)].join(', ');
  const parts = [
    ['Includes', RELATIONS.filter((r) => r.type === 'include' && r.from === id).map((r) => name(r.to))],
    ['Included in', RELATIONS.filter((r) => r.type === 'include' && r.to === id).map((r) => name(r.from))],
    ['Extended by', RELATIONS.filter((r) => r.type === 'extend' && r.to === id).map((r) => `${name(r.from)} ${r.when}`)],
    ['Extends', RELATIONS.filter((r) => r.type === 'extend' && r.from === id).map((r) => `${name(r.to)} ${r.when}`)],
  ];
  return parts.filter(([, items]) => items.length).map(([label, items]) => `${label}: ${list(items)}.`).join(' ');
}

const tables = () => USE_CASES.map((entry) => {
  const u = byId[entry.id];
  const rows = [
    ['Actors', u.actors], ['Description', u.description], ['Data', u.data], ['Stimulus', u.stimulus],
    ['Response', u.response], ['Comments', `${u.comments} ${relationText(u.id)}`.trim()],
  ];
  return `<table class="uc"><thead><tr><th colspan="2">${u.code} ${esc(u.name)}</th></tr></thead><tbody>${
    rows.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
}).join('\n');

const tableStyle = `
  table.uc { width: 100%; border-collapse: collapse; margin: 0 0 6mm; font-size: 9.5pt; line-height: 1.35; break-inside: avoid; }
  table.uc th, table.uc td { border: 1px solid ${INK}; padding: 1.2mm 2mm; text-align: left; vertical-align: top; }
  table.uc thead th { background: ${FILL}; font-size: 10.5pt; }
  table.uc tbody th { width: 28mm; font-weight: bold; }`;

module.exports = { useCaseDiagram, useCaseSheets, tables, tableStyle, count: USE_CASES.length };
