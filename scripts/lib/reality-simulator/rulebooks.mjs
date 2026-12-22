// Local R13 rulebooks. No customer registry writes.
import { readFileSync } from 'node:fs';
const deck = JSON.parse(readFileSync(new URL('../../../content/ecr-phi-card/ecr-phi-card-deck-registry-v2.json', import.meta.url)));
export function check(ok, message) {
  if (!ok) throw new Error(message);
}

const principles = [
  'simulation only', 'locked rules', 'free choice', 'stable uncertainty',
  'canonical cards', 'no ECR inference', 'traceable effects', 'unique posting',
  'no diagnosis', 'private answers', 'pause or skip', 'no prediction',
  'optional review', 'no reality writes', 'multiple goals', 'no child or AI entry',
  'versioned journal', 'no purchases or offline penalties'
];
export const charter = Object.freeze(Object.fromEntries(principles.map((rule, i) =>
  ['RP-' + String(i + 1).padStart(3, '0'), rule])));

// name, tradeoff, roles, resources, path, event, clock, endpoint, reflection, suggestion
const rows = [
  ['创业/Entrepreneurship','需求与承受力/Demand vs runway','创办人和首客/Founder and buyer','RM6000 · 20h','访谈到试单/Interview to trial','预售须交付/Presale requires delivery','月/Month','交付或转型/Deliver or pivot','何时辞职？/When to quit?','讨论试业期/Discuss trial period'],
  ['家庭/Family','时间与责任/Time vs duty','轮班者与伙伴/Worker and partner','RM30000 · 10 shifts','日历与照护/Calendar and care','跨城接送/Travel and pickups','月/Month','三个月/Quarter','谁付出时间？/Who spends time?','讨论替班/Discuss cover'],
  ['生意/Business','利润与现金/Profit vs cash','店主客户供应商/Shop buyer supplier','RM5000 · 20 units','采购至收款/Buy to collect','赊销记应收/Credit creates receivables','周/Week','收款周期/Collection cycle','够采购吗？/Enough to buy?','核对回款/Check receipts'],
  ['关系/Relationship','边界与承诺/Boundaries vs commitments','伙伴/Partners','2 slots each','私选与协商/Choose and negotiate','异地须同意/Distance needs agreement','事件/Event','安排或分歧/Agreement or dissent','还要谈什么？/What remains?','约谈/Discuss'],
  ['企业/Enterprise','订单与产能/Orders vs capacity','销售财务运营/Sales finance operations','RM50000 · 100 units','报价至履约/Quote to fulfil','超量拆单/Split excess orders','季/Quarter','履约或重组/Deliver or restructure','谁承担成本？/Who pays?','查额度/Check limits'],
  ['理财/Financial','储备与缺口/Reserves vs shortfall','管理者与出资人/Manager and contributor','RM30000 · +10000 −7500','收入至月末/Income to close','停薪与欠款/Income loss and arrears','月/Month','季度或结束/Quarter or close','何时不足？/When short?','学习现金流/Study cash flow'],
  ['职业/Career','进修与就业/Study vs work','求职者与导师/Applicant and mentor','6h per week · RM1200','技能至申请/Skills to application','结课后申请/Apply after study','半年/Half year','申请或暂留/Apply or stay','缺什么？/What is missing?','查技能/Check skills'],
  ['人生/Life','长期取舍/Long term choices','本人支持者/Self and supporter','20 years · RM3000','探索与转型/Explore and adapt','转折停步/Stop at transitions','逐月结算/Monthly in 1–5 years','退休或延续/Retire or continue','什么仍有影响？/What persists?','改变条件/Retry a condition'],
  ['团队/Team','依赖与人力/Dependencies vs staffing','协调人与执行者/Coordinator and worker','3 × 6h · 4 tasks','认领至验收/Claim to review','缺席先做前置/Absence prioritises prerequisites','周期/Cycle','交付或重排/Deliver or reschedule','何处等待？/Where is the delay?','拟备援/Plan backup'],
  ['世界/World','政策与成本/Policy vs cost','观察者决策者/Observer and planner','index 100 · budget 100','产业与家庭/Industry to household','能源成本传导/Energy cost transmission','年/Year','两年/Two years','谁受限？/Who is constrained?','查来源/Check source']
];
const books = rows.map(([name, goal, roles, start, path, event, clock, finish, review, suggestion], i) => ({
  identity: {id:'RB-' + String(i+1).padStart(2,'0'), version:1, locale:1, name, runnable:[1,5].includes(i)},
  goal, entry:'虚构自选/Fictional opt-in', roles, start, path, turn:'选择协商确认结算/Choose negotiate agree settle',
  dice:'固定种子六面/Seeded d6', phi:'仅获审教学/Reviewed teaching only', event,
  choices:'拒绝改约退出/Reject revise exit', consequences:'专账与延迟/Posting and delay', clock,
  interaction:'提议须同意/Consent required', finish, review, suggestion, privacy:'按席位/Seat only'
}));
export function catalogue() { return structuredClone(books); }
export function validate(list) {
  check(Array.isArray(list) && list.length === 10, 'COUNT');
  const ids = new Set();
  for (const book of list) {
    const id = book.identity?.id;
    const source = books.find(b => b.identity.id === id);
    check(source && !ids.has(id) && Object.keys(book).length === 18, 'BOOK');
    ids.add(id);
    // Only reviewed complete paths with a refusal and an exit may be compiled.
    for (const key of Object.keys(source)) {
      check(JSON.stringify(book[key]) === JSON.stringify(source[key]), 'LOCKED_' + key);
    }
    check(book.choices.includes('exit') && book.path && book.finish, 'DEAD_END');
    for (const label of [book.identity.name,book.goal,book.roles,book.event,book.review,book.suggestion])
      check(/[一-龥].*\/[A-Za-z]/u.test(label), 'LOCALE');
  }
  return true;
}
validate(books);

// R13B adds editorial triage, never a selection rule. Preserve R13's two
// earlier review references independently of the pending workbook rows.
const firstReview = new Set(['C02','T01','T04','F03','F06','P06']);
const conditionalReview = new Set(['D08','P03','P04','P06','P07','T06','T07','T08']);
export function teachingIndex() {
  check(deck.schemaVersion === 'PHI-OS-ECR-PHI-CARD-DECK-REGISTRY-v2.0.0' &&
    deck.cards.length === 48 && new Set(deck.cards.map(c=>c.cardId)).size === 48 &&
    deck.authority.randomDrawAllowed === false, 'DECK');
  return deck.cards.flatMap(({cardId}) => books.map(({identity:{id,version}}) => {
    const review = cardId === 'ECR-PC-T04' && id === 'RB-02' ? 'REVIEW-T04-FAM'
      : cardId === 'ECR-PC-C02' && id === 'RB-06' ? 'REVIEW-C02-FIN' : 'UNREVIEWED';
    const code=cardId.slice('ECR-PC-'.length);
    const priority=['RB-02','RB-06'].includes(id) && firstReview.has(code) ? 'FIRST'
      : conditionalReview.has(code) ? 'CONDITIONAL' : 'STANDARD';
    return {cardId, source:deck.schemaVersion, id, version, review,
      priority,approval:'PENDING',enabled:false};
  }));
}
export function fictionalChallenge(correct, total) {
  check([correct,total].every(Number.isSafeInteger) && correct >= 0 && correct <= total, 'WEIGHTS');
  return !total ? 'UNKNOWN' : BigInt(correct)*10n > BigInt(total)*7n ? 'FICTIONAL_PASS' : 'PRACTICE';
}
