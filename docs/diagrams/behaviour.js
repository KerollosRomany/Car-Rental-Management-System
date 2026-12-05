// Requirement 4, the context diagram, and requirement 5, the process model
// (UML activity diagrams, in three parts).
'use strict';
const drawio = require('./drawio');
const { INK, FILL, shapeStyle, Svg } = require('./svg');

const SYSTEM_FILL = '#fff3d6'; // an action that calls an external system

/* 4. Context diagram. */

function contextDiagram() {
  const s = new Svg(1700, 1000);

  const actor = (x, y, label) => {
    s.quiet(() => {
      s.ellipse(x, y - 36, 12, 12);
      s.line(x, y - 24, x, y + 10);
      s.line(x - 22, y - 10, x + 22, y - 10);
      s.line(x, y + 10, x - 17, y + 40);
      s.line(x, y + 10, x + 17, y + 40);
      s.text(x, y + 58, label, { size: 15, bold: true });
    });
    return s.d.vertex({ x: x - 22, y: y - 48, w: 44, h: 88, value: drawio.html(label), style: `shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;fontSize=15;fontStyle=1;${shapeStyle({})}`, merge: false });
  };
  // A component box: «stereotype», name and optional lines under a divider.
  const box = (x, y, w, h, stereotype, name, lines = []) => {
    s.quiet(() => {
      s.rect(x, y, w, h, { fill: FILL, sw: 2 });
      const head = y + (lines.length ? 40 : h / 2);
      s.text(x + w / 2, head - 14, stereotype, { size: 13 });
      s.text(x + w / 2, head + 12, name, { size: 16, bold: true });
      if (lines.length) s.line(x, y + 96, x + w, y + 96);
      lines.forEach((t, i) => s.text(x + 18, y + 122 + i * 28, t, { size: 14, anchor: 'start' }));
    });
    const value = `${drawio.html(stereotype)}<br><b>${drawio.html(name)}</b>`
      + (lines.length ? `<hr><div style="text-align:left;padding-left:12px">${lines.map(drawio.html).join('<br>')}</div>` : '');
    s.d.vertex({ x, y, w, h, value, style: `rounded=0;whiteSpace=wrap;fontSize=14;fontColor=${INK};${shapeStyle({ fill: FILL, sw: 2 })}`, merge: false });
  };
  const flow = (x1, x2, y, above, below, left, right) => {
    s.line(x1, y, x2, y);
    const mid = (x1 + x2) / 2;
    const lines = (t) => t.split('\n').length;
    s.text(mid, y - 10 - (lines(above) * 16) / 2, above, { size: 12.5, on: true, lh: 16 });
    if (below) s.text(mid, y + 10 + (lines(below) * 16) / 2, below, { size: 12.5, on: true, lh: 16 });
    s.text(x1 + 18, y - 10, left, { size: 13, bold: true, on: 'near' });
    s.text(x2 - 18, y - 10, right, { size: 13, bold: true, on: 'near' });
  };

  // The functions of the system are listed inside its box.
  box(650, 60, 400, 880, '«system»', 'Wayfare Car Rental Management System', [
    'Accounts and login', 'Car search and details', 'Rental requests and cancellation', 'Approval, key hand-over and return',
    'Fleet management', 'Customers and license verification', 'Payments and refunds (simulated)', 'Staff dashboard',
  ]);

  const visitor = actor(80, 150, 'Visitor');
  const customer = actor(80, 480, 'Customer');
  actor(80, 800, 'Staff (Admin)');
  s.link([[80, 430], [80, 232]], { end: 'triangle', from: customer, to: visitor });

  flow(102, 650, 140,
    'to system: search filters, rental dates,\nregistration details, license photo',
    'from system: car list, car details,\nbooked dates', '0..*', '1');
  flow(102, 650, 470,
    'to system: login, profile and password changes,\nlicense update, rental request, cancellation',
    'from system: access token, profile, license state,\nrental status, price, refund amount', '0..*', '1');
  flow(102, 650, 790,
    'to system: login, car data and photos, license decision,\napprove, reject, key hand-over, return, profile',
    'from system: access token, fleet, customers,\nrental requests, payments, dashboard figures', '1..*', '1');

  box(1420, 90, 250, 120, '«external system»', 'Cloudflare R2');
  box(1420, 420, 250, 120, '«database»', 'SQL Server');
  box(1420, 750, 250, 140, '«external system»', 'Web content hosts');

  flow(1050, 1420, 150,
    'to storage: license and car photos,\ndelete requests',
    'from storage: public photo URLs', '1', '1');
  flow(1050, 1420, 480,
    'to database: queries and changes to users, roles,\ncustomers, branches, cars, images, rentals',
    'from database: stored records', '1', '1');
  flow(1050, 1420, 820,
    'from hosts: fonts (Google Fonts), icons (unpkg),\ndate picker (jsDelivr), page photos (Unsplash)',
    '', '1', '1..*');
  return s;
}

/* 5. Process model: activity diagrams with one swimlane for each participant. */

function activity(lanes, height) {
  const W = 440;
  const s = new Svg(40 + lanes.length * W, height);
  const bottom = height - 20;
  s.quiet(() => {
    s.rect(20, 20, lanes.length * W, bottom - 20, { sw: 2 });
    s.rect(20, 20, lanes.length * W, 46, { fill: FILL, sw: 2 });
    lanes.forEach((name, i) => {
      if (i) s.line(20 + i * W, 20, 20 + i * W, bottom);
      s.text(20 + i * W + W / 2, 43, name, { size: 17, bold: true });
    });
  });
  lanes.forEach((name, i) => s.d.vertex({ x: 20 + i * W, y: 20, w: W, h: bottom - 20, value: drawio.html(name), style: `swimlane;startSize=46;collapsible=0;pointerEvents=0;fontStyle=1;fontSize=17;fontColor=${INK};${shapeStyle({ fill: FILL, sw: 2 })}`, attach: false, merge: false }));

  return {
    s,
    act: (x, y, text) => { s.rect(x - 120, y - 30, 240, 60, { rx: 22, fill: FILL }); s.text(x, y, text, { size: 14 }); },
    // An action that uses an external system, marked «system».
    call: (x, y, text) => { s.rect(x - 120, y - 36, 240, 72, { rx: 22, fill: SYSTEM_FILL }); s.text(x, y, `«system» ${text}`, { size: 13.5 }); },
    dec: (x, y) => {
      s.polygon([[x, y - 28], [x + 36, y], [x, y + 28], [x - 36, y]], '#fff');
      s.d.vertex({ x: x - 36, y: y - 28, w: 72, h: 56, style: `rhombus;${shapeStyle({})}`, outline: 'rhombus', merge: false });
    },
    start: (x, y) => s.ellipse(x, y, 12, 12, { fill: INK }),
    stop: (x, y) => {
      s.quiet(() => { s.ellipse(x, y, 15, 15); s.ellipse(x, y, 9, 9, { fill: INK }); });
      s.d.vertex({ x: x - 15, y: y - 15, w: 30, h: 30, style: `ellipse;shape=endState;${shapeStyle({ fill: INK })}`, outline: 'ellipse', merge: false });
    },
    go: (...points) => s.link(points, { end: 'arrow' }),
    // A line that joins another flow, so it has no arrow head.
    join: (...points) => s.link(points),
    guard: (x, y, text, anchor = 'middle') => s.label(x, y, text, { size: 13, anchor, on: 'near' }),
    note: (x, y, text) => s.text(x, y, text, { size: 14, bold: true }),
  };
}

/* 5a. Accounts and licenses. */
function processAccounts() {
  const { s, act, call, dec, start, stop, go, join, guard, note } = activity(['Visitor / Customer', 'System', 'Staff'], 1975);
  const C = 240;
  const S = 680;
  const T = 1120;

  start(C, 100);
  dec(C, 170);
  go([C, 112], [C, 142]);
  act(C, 265, 'Fill the registration form,\nadd a license photo');
  go([C, 198], [C, 235]);
  guard(C + 10, 215, '[new user]', 'start');

  act(S, 265, 'Check form data, password\nlength and unused email');
  go([C + 120, 265], [S - 120, 265]);
  dec(S, 360);
  go([S, 295], [S, 332]);
  go([S - 36, 360], [C, 360], [C, 295]);
  guard(555, 335, '[invalid or email used:\nshow errors]');

  call(S, 455, 'Cloudflare R2:\nstore license photo');
  go([S, 388], [S, 419]);
  guard(S + 10, 405, '[valid]', 'start');
  act(S, 560, 'Create Customer account;\nlicense Pending or Expired');
  go([S, 491], [S, 530]);

  act(C, 560, 'Log in with email\nand password');
  go([S - 120, 560], [C + 120, 560]);
  go([C - 36, 170], [50, 170], [50, 548], [C - 120, 548]);
  guard(95, 155, '[has account]');

  act(S, 660, 'Check email and password');
  go([C, 590], [C, 660], [S - 120, 660]);
  dec(S, 755);
  go([S, 690], [S, 727]);
  go([S - 36, 755], [80, 755], [80, 575], [C - 120, 575]);
  guard(555, 742, '[wrong: 401, try again]');

  act(S, 850, 'Issue access token\nwith the role');
  go([S, 783], [S, 820]);
  guard(S + 10, 802, '[correct]', 'start');
  dec(C, 850);
  go([S - 120, 850], [C + 36, 850]);
  guard(C + 100, 836, 'what next?');

  act(C, 960, 'Change name,\nemail or phone');
  go([C, 878], [C, 930]);
  guard(C + 10, 902, '[profile]', 'start');
  act(S, 960, 'Check email is unused,\nsave the profile');
  go([C + 120, 960], [S - 120, 960]);

  act(C, 1060, 'Enter current and\nnew password');
  go([C - 36, 850], [70, 850], [70, 1060], [C - 120, 1060]);
  guard(80, 1015, '[password]', 'start');
  act(S, 1060, 'Check both and\nchange the password');
  go([C + 120, 1060], [S - 120, 1060]);

  act(C, 1160, 'Enter expiry date,\noptional new photo');
  go([70, 1060], [70, 1160], [C - 120, 1160]);
  guard(80, 1115, '[license]', 'start');
  dec(S, 1160);
  go([C + 120, 1160], [S - 36, 1160]);
  guard(S, 1118, 'new photo?');
  call(S, 1255, 'Cloudflare R2:\nstore new, delete old photo');
  go([S, 1188], [S, 1219]);
  guard(S + 10, 1204, '[yes]', 'start');
  act(S, 1350, 'Save license; state\nPending or Expired');
  go([S, 1291], [S, 1320]);
  go([S + 36, 1160], [830, 1160], [830, 1350], [S + 120, 1350]);
  guard(765, 1146, '[no]');

  dec(S, 1440);
  go([S, 1380], [S, 1412]);
  join([S + 120, 960], [860, 960], [860, 1440]);
  join([S + 120, 1060], [860, 1060]);
  go([860, 1440], [S + 36, 1440]);
  act(C, 1440, 'Log out');
  go([S - 36, 1440], [C + 120, 1440]);
  stop(C, 1535);
  go([C, 1470], [C, 1520]);

  s.line(20, 1580, 1340, 1580, { dash: '8 5', free: true });
  note(C, 1622, 'License verification: any time\nafter registration or a license update');
  start(T, 1625);
  act(T, 1695, 'Open the customer list\nand one customer');
  go([T, 1637], [T, 1665]);
  act(S, 1695, 'Show details, license photo\nand rental history');
  go([T - 120, 1695], [S + 120, 1695]);
  act(T, 1795, 'Check license photo\nand expiry date');
  go([S, 1725], [S, 1795], [T - 120, 1795]);
  dec(T, 1885);
  go([T, 1825], [T, 1857]);
  act(S, 1840, 'Mark license Verified');
  go([T - 36, 1885], [930, 1885], [930, 1840], [S + 120, 1840]);
  guard(1010, 1871, '[genuine]');
  act(S, 1910, 'Set Pending, or Expired\nif the date has passed');
  go([T, 1913], [T, 1920], [S + 120, 1920]);
  guard(1000, 1907, '[not accepted]');
  stop(C, 1875);
  go([S - 120, 1840], [C, 1840], [C, 1860]);
  join([S - 120, 1910], [C, 1910], [C, 1890]);
  return s;
}

/* 5b. The life of a rental. */
function processRentals() {
  const { s, act, dec, start, stop, go, guard } = activity(['Customer', 'System', 'Staff'], 1910);
  const C = 240;
  const S = 680;
  const T = 1120;

  start(C, 100);
  act(C, 170, 'Search and filter cars');
  act(C, 255, 'Select a car and dates');
  dec(C, 345);
  act(C, 440, 'Register or log in');
  act(C, 540, 'Send rental request');
  go([C, 112], [C, 140]);
  go([C, 200], [C, 225]);
  go([C, 285], [C, 317]);
  go([C, 373], [C, 410]);
  guard(C + 10, 390, '[not logged in]', 'start');
  go([C, 470], [C, 510]);
  go([C - 36, 345], [60, 345], [60, 540], [C - 120, 540]);
  guard(120, 330, '[logged in]');

  dec(S, 540);
  act(S, 255, 'Show error message');
  go([C + 120, 540], [S - 36, 540]);
  go([S, 512], [S, 285]);
  go([S - 120, 255], [C + 120, 255]);
  guard(S + 10, 420, '[a check fails:\ndates, license,\nmaintenance, booked]', 'start');

  act(S, 640, 'Calculate total, take payment,\nsave rental as Pending');
  go([S, 568], [S, 610]);
  guard(S + 10, 590, '[all checks pass]', 'start');

  dec(C, 740);
  go([S - 120, 640], [C, 640], [C, 712]);
  guard(C + 10, 695, 'cancel while pending?', 'start');

  act(S, 820, 'Cancelled:\nrefund 100%');
  go([C, 768], [C, 820], [S - 120, 820]);
  guard(C + 70, 808, '[yes]');
  stop(S, 900);
  go([S, 850], [S, 885]);

  act(T, 740, 'Review request');
  go([C + 36, 740], [T - 120, 740]);
  guard(520, 728, '[no]');

  dec(T, 970);
  go([T, 770], [T, 942]);
  guard(T - 10, 920, 'approve?', 'end');

  act(S, 970, 'Rejected: save reason,\nrefund 100%');
  go([T - 36, 970], [S + 120, 970]);
  guard(940, 958, '[no]');
  stop(S, 1055);
  go([S, 1000], [S, 1040]);

  dec(S, 1140);
  go([T, 998], [T, 1140], [S + 36, 1140]);
  guard(T + 10, 1050, '[yes]', 'start');
  guard(S, 1098, 'still available?');

  act(T, 1220, 'See error\n(request stays Pending)');
  go([S, 1168], [S, 1220], [T - 120, 1220]);
  guard(940, 1208, '[no]');
  go([T + 120, 1220], [1310, 1220], [1310, 740], [T + 120, 740]);

  act(S, 1310, 'Mark rental Approved');
  go([S - 36, 1140], [520, 1140], [520, 1310], [S - 120, 1310]);
  guard(570, 1128, '[yes]');

  dec(C, 1400);
  go([S - 120, 1320], [C, 1320], [C, 1372]);
  guard(C + 10, 1357, 'cancel before pick-up?', 'start');

  act(S, 1485, 'Refused: keep 10% fee,\nrefund 90%');
  go([C, 1428], [C, 1485], [S - 120, 1485]);
  guard(C + 70, 1473, '[yes]');
  stop(S, 1555);
  go([S, 1515], [S, 1540]);

  act(T, 1400, 'At pick-up: check the\ndriving license (manual)');
  go([C + 36, 1400], [T - 120, 1400]);
  guard(520, 1388, '[no]');
  act(T, 1500, 'Hand over keys\n(on or after start date)');
  go([T, 1430], [T, 1470]);

  act(S, 1620, 'Rental Active,\ncar Rented');
  go([T, 1530], [T, 1620], [S + 120, 1620]);

  act(C, 1710, 'Drive, then return the car');
  go([S - 120, 1620], [C, 1620], [C, 1680]);
  act(T, 1710, 'Record return');
  go([C + 120, 1710], [T - 120, 1710]);

  act(S, 1800, 'Rental Completed,\ncar Available');
  go([T, 1740], [T, 1800], [S + 120, 1800]);
  stop(S, 1868);
  go([S, 1830], [S, 1853]);
  return s;
}

/* 5c. Fleet, payments, dashboard and staff profile. */
function processAdministration() {
  const { s, act, call, dec, start, stop, go, join, guard } = activity(['Staff', 'System', '«system» Cloudflare R2'], 1820);
  const T = 240;
  const S = 680;
  const R = 1120;

  start(T, 100);
  act(T, 170, 'Log in on the staff page');
  go([T, 112], [T, 140]);
  act(S, 170, 'Check credentials\nand Admin role');
  go([T + 120, 170], [S - 120, 170]);
  dec(S, 260);
  go([S, 200], [S, 232]);
  go([S - 36, 260], [T, 260], [T, 200]);
  guard(548, 246, '[wrong or not Admin]');

  act(S, 350, 'Load fleet, rentals,\ncustomers and payments');
  go([S, 288], [S, 320]);
  guard(S + 10, 306, '[Admin]', 'start');
  act(T, 350, 'View dashboard');
  go([S - 120, 350], [T + 120, 350]);
  dec(T, 450);
  go([T, 380], [T, 422]);
  guard(T + 80, 436, 'next task?');

  // Task choice: one trunk down the left side.
  join([T - 36, 450], [45, 450], [45, 1560]);
  const task = (y, guardText, text) => {
    act(T, y, text);
    go([45, y], [T - 120, y]);
    guard(55, y - 42, guardText, 'start');
  };
  // Each finished task returns to the dashboard along one trunk.
  join([880, 450], [880, 1500]);
  go([880, 450], [T + 36, 450]);
  // Add car
  task(560, '[add car]', 'Enter car data,\n1 to 8 photos');
  act(S, 560, 'Check year, status, photos,\nbranch and plate');
  go([T + 120, 560], [S - 120, 560]);
  dec(S, 650);
  go([S, 590], [S, 622]);
  go([S - 36, 650], [T, 650], [T, 590]);
  guard(S - 130, 636, '[invalid: errors]');
  call(R, 650, 'store the photos');
  go([S + 36, 650], [R - 120, 650]);
  guard(800, 636, '[valid]');
  act(S, 740, 'Save car and images');
  go([R, 686], [R, 740], [S + 120, 740]);
  join([S, 770], [S, 800], [880, 800]);

  // Edit car
  task(850, '[edit car]', 'Change data, photos\nor status');
  act(S, 850, 'Check rent status, bookings,\nphotos and plate');
  go([T + 120, 850], [S - 120, 850]);
  dec(S, 940);
  go([S, 880], [S, 912]);
  go([S - 36, 940], [T, 940], [T, 880]);
  guard(S - 130, 926, '[not allowed: errors]');
  call(R, 940, 'store new photos');
  go([S + 36, 940], [R - 120, 940]);
  guard(800, 926, '[allowed]');
  act(S, 1030, 'Save the changes');
  go([R, 976], [R, 1030], [S + 120, 1030]);
  call(R, 1120, 'delete removed photos');
  go([S, 1060], [S, 1120], [R - 120, 1120]);
  join([R, 1156], [R, 1165], [880, 1165]);

  // Delete car
  task(1220, '[delete car]', 'Confirm Delete on a car');
  dec(S, 1220);
  go([T + 120, 1220], [S - 36, 1220]);
  go([S, 1192], [S, 1180], [T + 60, 1180], [T + 60, 1190]);
  guard(572, 1168, '[has rentals: set maintenance]');
  act(S, 1305, 'Delete car and\nimage records');
  go([S, 1248], [S, 1275]);
  guard(S + 10, 1262, '[never rented]', 'start');
  call(R, 1305, 'delete the photos');
  go([S + 120, 1305], [R - 120, 1305]);
  join([R, 1341], [R, 1355], [880, 1355]);

  // View payments
  task(1400, '[payments]', 'Open the payments page');
  act(S, 1400, 'List paid, refunded\nand kept amounts');
  go([T + 120, 1400], [S - 120, 1400]);
  join([S + 120, 1400], [880, 1400]);

  // Staff profile
  task(1500, '[profile]', 'Change name,\nemail or phone');
  act(S, 1500, 'Check email is unused,\nsave the profile');
  go([T + 120, 1500], [S - 120, 1500]);
  join([S + 120, 1500], [880, 1500]);

  // Log out
  act(T, 1640, 'Log out');
  go([45, 1560], [45, 1640], [T - 120, 1640]);
  guard(55, 1598, '[log out]', 'start');
  stop(T, 1740);
  go([T, 1670], [T, 1725]);
  return s;
}

module.exports = { contextDiagram, processAccounts, processRentals, processAdministration };
