import {gatePositions} from './terminal-concourse.js';
import {sharing} from './lines.js';
// 1F, looking north (-Z) from the south entrance. The original gate bodies,
// west wall cabinets and their colliders belong to generateNeoStation.
const ink = 0x2b2f32, rubber = 0x1b1d1f, steel = 0xb2b7b9, white = 0xe9e8e4;
const jade = 0x00846e, mint = 0x64ffba, amber = 0xffbd38, oak = 0xaa7144;
const navy = '#0d2134', paper = '#f5fbff', green = '#006b56', gold = '#ffca3e';

// Design in a virtual 128px-high canvas. Keys identify the artwork, so every
// instance of the same reader or machine shares its texture.
function art(id, width, background, paint) {
  const draw = (ctx, w, h) => {
    ctx.save();
    ctx.scale(w / width, h / 128);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const rect = (x, y, dx, dy, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, dx, dy);
    };
    const text = (s, x, y, px, color = paper, max = width) => {
      ctx.fillStyle = color;
      ctx.font = 'bold ' + px + 'px "Noto Sans JP", "Yu Gothic", sans-serif';
      ctx.fillText(s, x, y, max);
    };
    rect(0, 0, width, 128, background);
    paint(rect, text);
    ctx.restore();
  };
  draw.key = 'terminal:hall:' + id;
  return draw;
}

function board(jp, en, mark, bg = navy, stripe = '#30e4c1') {
  return art(jp + en + mark, 512, bg, (r, t) => {
    r(0, 0, 512, 7, stripe);
    r(16, 19, 96, 96, stripe);
    t(mark, 64, 68, 72, navy, 88);
    t(jp, 311, 49, 48, paper, 368);
    t(en, 311, 97, 22, paper, 368);
  });
}

function routeBoard(cfg) {
  const lines = cfg.trains.map((train, k) => [sharing(k, train.name)?.map(l => l.town).join('・') ?? train.dest, train.glowColor]);
  return art('routes:' + JSON.stringify(lines), 576, '#edf3ef', (r, t) => {
    r(0, 0, 576, 29, navy);
    t('行先案内    /    DESTINATIONS', 288, 16, 19);
    lines.forEach(([dest, color], i) => {
      const x = i * 144;
      r(x, 29, 144, 9, color);
      r(x + 55, 44, 34, 33, navy);
      t(i + 1, x + 72, 61, 26);
      t(dest, x + 72, 99, 21, navy, 135);
      if (i) r(x, 43, 1, 78, '#99a8b0');
    });
  });
}

// Local coordinates for appliances facing the south entrance or the western
// concourse. Positive depth points out from the cabinet towards the customer.
function counterFace(b, x, z, west) {
  const yaw = west ? Math.PI / 2 : 0;
  return {
    box(u, y, v, w, h, d, color, kind, pitch = 0) {
      b.box(x + (west ? v : u), y, z + (west ? -u : v), w, h, d, color, kind, pitch, yaw);
    },
    sign(u, y, v, w, h, image) {
      b.sign(x + (west ? v : u), y, z + (west ? -u : v), w, h, yaw, image);
    }
  };
}

function ticketGates(b) {
  const {cfg, box, hit, sign} = b;
  const z = -676;
  const gates = gatePositions(cfg.gateCount);
  const header = board('中央改札', 'Central Gate', '↑');
  const exit = board('南口', 'South Exit', '↑', navy, gold);
  const tracks = board('のりば  1 – 4', 'Platforms   •   3F', '↑', '#123c59');
  const ic = art('reader', 96, '#05141e', (r, t) => {
    t('↑', 48, 41, 76, '#66ffac');
    r(8, 79, 80, 42, '#045d91');
    t('IC', 48, 101, 36);
  });

  // Double-sided gantry. Rods meet the 9m ceiling and leave the central
  // departure board unobstructed (its bottom edge is at 4.7m).
  const width = Math.max(23,2*Math.max(-gates[0],gates.at(-1))+3);
  box(0, 3.6, z, width, 1.5, .38, ink, 'dark');
  box(0, 2.86, z, width, .06, .41, white);
  box(0, 2.822, z, width - .2, .024, .22, 0xfff4cf, 'lit');
  for (let i = -2; i <= 2; i++) {
    const x = i * (width - 1) / 4;
    box(x, 6.67, z, .09, 4.66, .09, steel);
    box(x, 4.34, z, .27, .2, .3, steel);
  }
  for (const side of [-1, 1]) {
    const x = side * width * .335;
    sign(x, 3.6, z + .2, 5.2, 1.3, 0, tracks);
    sign(x, 3.6, z - .2, 5.2, 1.3, Math.PI, exit);
    for (const face of [-1, 1]) {
      box(side * width * .17, 3.6, z + face * .2, width * .33 - 5.65, .08, .024, mint, 'lit');
    }
  }
  sign(0, 3.6, z + .2, 5.56, 1.39, 0, header);
  sign(0, 3.6, z - .2, 5.56, 1.39, Math.PI, exit);

  for(const side of [-1,1]){
    const end=side<0?gates[0]:gates.at(-1);
    const len=32.1-Math.abs(end),mid=end+side*len*.5;
    box(mid,.59,z,len,1.03,.08,0x88aaba,'glass');
    box(mid,1.11,z,len,.08,.17,ink);
    box(mid,.17,z,len,.16,.14,rubber,'dark');
    for(let j=0;j<=len;j+=1.85)box(end+side*j,.61,z,.1,1.04,.12,steel);
    hit(mid,.59,z,len,1.03,.12);
  }
  for(let i=0;i<gates.length;i++){
    const x=gates[i];
    const accent = parseInt((i % 2 ? cfg.subAccent : cfg.accent).slice(1), 16);
    box(x, .56, z, .389, .84, 2.16, steel);
    box(x, .16, z, .407, .16, 2.19, rubber, 'dark');
    box(x, 1.046, z, .435, .12, 2.24, ink);
    box(x, .956, z, .414, .06, 2.2, accent, 'lit');
    for (const s of [-1, 1]) {
      const end = z + s * 1.07;
      // Flush folded paddles, removable side panel and optical sensors.
      box(x + s * .2, .58, z, .035, .66, .43, 0x973544);
      box(x + s * .204, .58, z + .67, .021, .6, .63, white);
      for (const v of [-.72, 0, .72]) box(x + s * .216, .84, z + v, .03, .079, .12, rubber);
      box(x, .63, end, .37, .68, .13, white);
      box(x, .688, end + s * .062, .29, .376, .042, ink);
      sign(x, .688, end + s * .086, .25, .333, s > 0 ? 0 : Math.PI, ic);
      box(x, .995, end + s * .055, .304, .091, .05, amber);
      box(x, .995, end + s * .083, .235, .027, .025, rubber, 'dark');
      // Illuminated contactless pad and the low status beacon behind it.
      box(x, 1.125, z + s * .83, .332, .05, .365, 0x087997);
      box(x, 1.154, z + s * .83, .256, .014, .282, 0x51edff, 'lit');
      box(x, 1.167, z + s * .83, .177, .017, .201, 0x1254a5);
      box(x, 1.178, z + s * .4, .312, .15, .13, rubber);
      box(x, 1.196, z + s * .466, .25, .064, .02, mint, 'lit');
      box(x, .109, z + s * 1.54, .605, .015, .54, 0xf0ba39, 'stone');
      for (let j = -2; j <= 2; j++) {
        box(x + j * .115, .122, z + s * 1.54, .046, .015, .412, 0xffcf58, 'stone');
      }
    }
  }
}

const products = [
  ['近距離きっぷ', 'Local Tickets', 'A', '#00644b', 0x0f996d, ['おとな', 'こども', '回数券', '乗車券']],
  ['指定席券売機', 'Reserved Seats', 'B', '#3d2872', 0x8462cc, ['指定席', '自由席', '予約受取', '変更']],
  ['IC チャージ', 'IC Card Recharge', 'C', '#00578f', 0x1077bc, ['1,000', '2,000', '5,000', '10,000']]
];

function machineScreen([jp, en, mark, bg, , buttons]) {
  return art('machine:' + mark, 192, '#e6f3f5', (r, t) => {
    r(0, 0, 192, 29, bg);
    t(jp, 96, 15, 18);
    buttons.forEach((button, i) => {
      const x = 6 + (i % 2) * 92, y = 34 + Math.floor(i / 2) * 36;
      r(x, y, 87, 31, bg);
      t(button, x + 43, y + 16, 16);
    });
    t(en, 96, 116, 14, navy);
  });
}

function machines(b, west) {
  const x = west ? -96.91 : -44, z = west ? -648 : -674.5;
  const {box, sign} = counterFace(b, x, z, west);
  const bay = west ? 6 : 8;
  const width = 3 * bay;
  const routes = routeBoard(b.cfg);
  if (!west) {
    box(0, 1.98, -1.5, width, 3.8, 3, ink);
    b.hit(x, 1.98, z - 1.24, width, 3.8, 3.52);
  } else {
    box(0, 2.927, -.994, width, 1.86, 1.98, ink);
  }
  box(0, 1.058, .04, width, 1.95, .19, rubber, 'dark');
  box(0, .25, .158, width, .28, .16, steel);
  box(0, 3.98, -.54, width + .3, .24, 3.1, steel);
  box(0, 3.836, .76, width, .05, .229, 0xffefd2, 'lit');
  box(0, 2.094, .23, width, .112, .49, oak, 'wood');
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * bay;
    box(u, 1.96, .225, .156, 3.76, .514, steel);
    box(u, 1.96, .494, .115, 3.76, .035, oak, 'wood');
  }
  products.forEach((product, i) => {
    const [jp, en, mark, bg, color] = product;
    const u = (i - 1) * bay, gap = (bay - .42) / 4;
    const screen = machineScreen(product);
    const title = board(jp, en, mark, bg);
    box(u, 2.979, .084, bay - .25, 1.577, .14, rubber);
    const panel = (bay - .6) / 2;
    sign(u - panel * .51, 2.98, .167, panel, panel / 4, title);
    sign(u + panel * .51, 2.98, .167, panel, panel / 4.5, routes);
    box(u, 1.89, .238, bay - .2, .254, .236, color);
    box(u, 1.733, .307, bay - .214, .049, .15, 0xfff6dc, 'lit');
    for (let j = -1.5; j <= 1.5; j++) {
      const a = u + gap * j;
      // Recessed touch display, phone, banknote, coin and ticket slots.
      box(a, 1.052, .21, gap - .066, 1.327, .22, white);
      box(a, .595, .325, gap - .118, .395, .07, steel);
      box(a, 1.37, .314, 1.024, .61, .154, ink);
      sign(a - .08, 1.37, .399, .764, .508, screen);
      box(a + .408, 1.37, .41, .12, .47, .104, rubber);
      for (const s of [-1, 1]) box(a + .408, 1.37 + s * .177, .45, .156, .113, .101, ink);
      box(a, .934, .395, 1.044, .273, .195, 0x25394c);
      box(a - .273, .966, .499, .381, .081, .025, amber);
      box(a - .273, .967, .517, .329, .04, .025, rubber);
      box(a + .11, .94, .495, .153, .184, .021, 0x168ba3);
      box(a + .11, .94, .514, .117, .146, .023, 0x6be3ff, 'lit');
      box(a + .361, .958, .501, .154, .121, .035, steel);
      box(a + .361, .967, .526, .027, .085, .019, rubber);
      box(a, .782, .4, 1.077, .041, .325, steel);
      box(a - .176, .63, .37, .503, .111, .065, rubber);
      box(a - .176, .577, .411, .505, .03, .12, mint, 'lit');
      box(a + .31, .62, .38, .304, .163, .102, ink);
      box(a + .31, .57, .438, .309, .031, .108, steel);
      box(a, .106, 1.752, gap * .78, .014, .104, 0xf5c54e, 'stone');
    }
  });
}

function ticketOffice({box, hit, sign}) {
  const z = -674.5;
  const help = board('有人改札', 'Staff Assistance', '?', navy, gold);
  const ticket = board('きっぷうりば', 'Ticket Office', '1–3', green);
  const tourist = board('観光案内', 'Travel Information', 'i', '#164f78');
  const order = board('受付番号券', 'Take a Number', '↓', navy, gold);
  const services = [[34.5, help, amber], [43, ticket, mint], [52.5, tourist, 0x48bfff]];

  // Staff enclosure is 6m deep. Its north wall clears the column at z=-682.
  hit(44, 1.99, z - 2.41, 24, 3.82, 6.16);
  box(44, 1.97, z - 5.36, 24, 3.78, .26, ink);
  box(44, 4.02, z - 2.1, 24.6, .34, 7.06, white);
  box(44, 3.24, z + .13, 24, 1.29, .61, ink, 'dark');
  box(44, 2.557, z + .12, 24, .086, .69, oak, 'wood');
  box(44, 3.819, z + 1.1, 23.88, .048, .218, 0xfff3cf, 'lit');
  box(44, 1.03, z - 5, 23.93, 1.91, .556, white);
  for (const u of [32.12, 37, 49, 55.88]) {
    box(u, 1.965, z - 2.51, .24, 3.77, 5.38, steel);
    box(u, 1.329, z + .289, .248, 2.499, .231, oak, 'wood');
  }
  for (const [x, title, color] of services) {
    sign(x, 3.215, z + .445, 4.4, 1.1, 0, title);
    box(x, 3.216, z - 1.83, 4.296, .14, .395, 0xfff2d5, 'lit');
    box(x, .756, z + .34, 4.35, .095, .036, color, 'lit');
  }
  // Rear service window, shuttered by the station-side staff partition.
  box(34.5, 1.618, z - 5.506, 4.113, 1.442, .064, steel);
  box(34.5, 1.611, z - 5.544, 3.936, 1.307, .036, 0x244457);
  box(34.5, 1.08, z - 5.613, 4.12, .094, .352, white);
  sign(34.5, 3.177, z - 5.509, 4.4, 1.1, Math.PI, help);
  for (let x = 37.5; x < 56; x += .6) box(x, 2, z - 5.519, .159, 3.61, .092, oak, 'wood');

  for (let i = 0; i < 5; i++) {
    const x = [34.5, 39, 43, 47, 52.5][i];
    const width = [4.76, 3.87, 4, 3.87, 6.76][i];
    const desk = i === 1 ? .838 : 1.01; // lowered end counter
    box(x, .45, z, width, .727, .617, oak, 'wood');
    box(x, desk - .1, z, width, .186, .617, steel);
    box(x, desk, z + .115, width, .087, 1.063, white, 'stone');
    box(x, (desk + 2.77) * .5, z - .061, width - .1, 2.24 - desk, .044, 0xc3deeb, 'glass');
    box(x, desk + .264, z - .061, width - .1, .032, .064, steel);
    for (const s of [-1, 1]) {
      box(x + s * (width * .5 - .049), 1.646, z - .058, .068, 1.72, .084, steel);
      box(x + s * .79, desk + .1, z - .008, .375, .065, .599, ink);
      box(x + s * .79, desk + .14, z - .008, .328, .031, .554, steel);
    }
    // Counter terminal and the display on the employee's desk.
    box(x, desk + .123, z + .35, .341, .16, .286, ink);
    box(x, desk + .207, z + .366, .253, .021, .194, mint, 'lit');
    box(x - .62, .83, z - .91, 2.11, .106, 1.202, white);
    box(x - .62, .46, z - .91, 1.401, .752, .475, steel);
    box(x - .95, 1.167, z - .948, .105, .672, .094, steel);
    box(x - .95, 1.375, z - .91, .788, .474, .079, ink, 'metal', -.14);
    box(x - .95, 1.44, z - .858, .216, .075, .015, steel);
    box(x, .48, z - 1.945, .113, .749, .109, steel);
    box(x, .12, z - 1.945, .708, .077, .148, rubber);
    box(x, .58, z - 1.945, .547, .107, .574, 0x255788);
    box(x, .958, z - 2.2, .55, .648, .123, 0x255788, 'dark', -.13);
    // Lit number blades, paper racks and ledges.
    if (i > 0 && i < 4) {
      const number = art('desk:' + i, 128, green, (r, t) => t(i, 64, 69, 108));
      box(x, 2.215, z + .259, .605, .605, .25, ink);
      sign(x, 2.215, z + .392, .556, .556, 0, number);
      box(x + 1.5, 1.031, z + 1.733, .069, 1.14, 3.703, 0xbddeed, 'glass');
      box(x + 1.5, .632, z + 1.737, .094, 1.059, 3.706, oak, 'wood');
      hit(x + 1.5, .86, z + 2.128, .094, 1.548, 2.925);
    } else {
      for (let j = 0; j < 5; j++) {
        box(x + 1.342 + .146 * j, 1.304, z + .197, .123, .46 - .033 * j, .174,
          [0x85babc, white, amber, jade, 0x93434a][j]);
      }
    }
    box(x, .11, z + 3.919, 2.28, .016, .098, amber, 'stone');
  }
  // Number-dispenser island facing the queue, with free passage either side.
  box(37.5, .16, z + 5.354, .858, .148, .835, rubber);
  box(37.5, .714, z + 5.354, .51, 1.094, .394, steel);
  box(37.5, 1.359, z + 5.354, 1.04, .585, .472, ink);
  sign(37.5, 1.419, z + 5.601, .963, .241, 0, order);
  box(37.5, 1.195, z + 5.612, .347, .055, .089, mint, 'lit');
  hit(37.5, .87, z + 5.354, .858, 1.57, .835);
}

function lockers(b) {
  const {box, sign} = counterFace(b, -97.02, -678, true);
  const screen = art('locker', 152, navy, (r, t) => {
    t('空きあり', 76, 23, 26, '#7efbd2');
    r(8, 43, 136, 34, green);
    t('預ける  IN', 76, 60, 19);
    r(8, 85, 136, 34, '#165ea3');
    t('取出し  OUT', 76, 102, 19);
  });
  box(0, 1.014, .089, 16, 1.862, .211, rubber, 'dark');
  box(0, 2.503, -.63, 16, 1.182, 1.731, ink);
  box(0, 3.124, -.579, 16.254, .159, 1.962, steel);
  box(0, 1.97, .267, 15.927, .048, .161, 0xfff2db, 'lit');
  for (const s of [-1, 1]) {
    const u = s * 4;
    const title = board('コインロッカー', 'Coin Lockers', s < 0 ? 'L1' : 'L2');
    sign(u, 2.511, .249, 4.04, 1.01, title);
    // Two groups, each with 8 small, 6 medium and 4 suitcase-size doors.
    for (let j = -3; j <= 3; j++) {
      const a = u + j * 1.112;
      if (j === 0) {
        box(u, 1.019, .28, 1, 1.779, .245, steel);
        box(u, 1.248, .415, .812, .765, .115, ink);
        sign(u, 1.265, .482, .752, .635, screen);
        box(u, .796, .464, .305, .062, .166, mint, 'lit');
        box(u, .637, .417, .671, .153, .123, ink);
        box(u, .11, 1.552, .895, .018, .121, amber, 'stone');
        continue;
      }
      const rows = 5 - Math.abs(j);
      const h = 1.777 / rows;
      for (let k = 0; k < rows; k++) {
        const y = .137 + (k + .5) * h;
        const busy = (j + k + s) % 3 === 0;
        box(a, y, .218, 1.073, h - .025, .104, k % 2 ? 0xa9becf : 0xc9d8db);
        box(a + .422, y, .294, .141, .256, .067, ink);
        box(a + .422, y + .081, .333, .091, .049, .019, busy ? 0xff5a49 : mint, 'lit');
        box(a + .422, y - .045, .343, .047, .117, .053, steel);
        box(a - .378, y + h * .261, .277, .197, .064, .024, 0x255578);
      }
    }
  }
}

export function buildGates(b) {
  ticketGates(b);
  machines(b, false);
  machines(b, true);
  ticketOffice(b);
  lockers(b);
}
