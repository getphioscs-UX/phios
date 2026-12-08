
import { SYMBOLIC_INTAKE_VERSION, SYMBOLIC_INTAKE_FIELDS, SYMBOLIC_INTAKE_TOPICS, normalizeSymbolicIntake } from './symbolic-reading-intake-contract-r1.js';

const labels = {
  title:['Confirm your reading question','确认这次阅读的问题'],
  topic:['Topic','主题'],
  situation:['Current situation','目前的情况'],
  people:['People or relationships involved','涉及的人或关系'],
  events:['What has already happened','已经发生的事'],
  choices:['Options you are considering','正在考虑的选择'],
  constraints:['Limits, resources or concerns','限制、资源或顾虑'],
  concern:['What do you want to understand?','你想弄清楚什么？'],
  deadline:['Relevant deadline','相关期限'],
  confirmedQuestion:['Reading question (leave blank to use your original question)','确认后的阅读问题（留空则沿用原题）'],
  privacy:['Use these details only to confirm your question on this page. Your background will not be sent or saved to your account, and the reading does not use it.','这些资料只用于在本页确认问题。背景不会发送或保存到账户，也不会用于生成解读。'],
  guidance:['Share only what matters to your question. Optional fields can be left blank or marked unknown.','只填写与问题有关的信息。可选项可留空或填写“未知”。'],
  confirm:['Confirm question and background','确认问题与背景']
};
const topicLabels = [
  ['Work','事业'],['Relationship','伴侣关系'],['Family','家庭'],
  ['Business','商业'],['Financial pressure','财务压力'],['Personal direction','个人方向']
];
const notices = {
  confirmation:['Confirm the question and give permission to use the background before continuing.','请先确认问题并授权使用本次背景。'],
  topic:['Choose a reading topic.','请选择阅读主题。'],
  originalQuestion:['Enter your original question above.','请在上方填写原题。'],
  confirmedQuestion:['Enter a specific reading question.','请填写具体的阅读问题。'],
  situation:['Add a relevant situation, event, option or constraint.','请补充一项相关处境、事件、选择或限制。'],
  concern:['Enter what you hope to understand.','请填写你想弄清楚的困扰。'],
  edited:['The details changed. Confirm again before selecting a new draw or cast.','资料已更改。请重新确认，再开始新一次选牌或起卦。'],
  ready:['Question and background confirmed.','已确认问题与背景。']
};
const locale = () => String(document.documentElement.lang).toLowerCase().startsWith('zh') ? 'zh-Hans' : 'en';
const local = pair => pair[locale() === 'en' ? 0 : 1];

export function mountSymbolicIntake(questionNode) {
  const panel = document.createElement('fieldset');
  panel.className = 'cx-card';
  panel.innerHTML = '<legend data-intake-label="title"></legend><p data-intake-label="guidance"></p>' +
    '<label><span data-intake-label="topic"></span><select data-intake-topic><option value="">—</option>' +
    SYMBOLIC_INTAKE_TOPICS.map(value => '<option value="'+value+'"></option>').join('') + '</select></label>' +
    [...SYMBOLIC_INTAKE_FIELDS,'confirmedQuestion'].map(field =>
      '<label style="display:block;margin-block:.5rem"><span data-intake-label="'+field+'"></span>' +
      '<textarea rows="2" maxlength="800" autocomplete="off" data-intake-field="'+field+'"></textarea></label>').join('') +
    '<label><input type="checkbox" data-intake-privacy> <span data-intake-label="privacy"></span></label>' +
    '<button type="button" class="cx-button" data-intake-confirm data-intake-label="confirm"></button>' +
    '<p role="status" data-intake-status></p><p data-intake-confirmed-question hidden></p>';
  questionNode.insertAdjacentElement('afterend',panel);
  const q = selector => panel.querySelector(selector);
  const status = q('[data-intake-status]');
  const summary = q('[data-intake-confirmed-question]');
  const topic = q('[data-intake-topic]');
  const privacy = q('[data-intake-privacy]');
  const fields = [...panel.querySelectorAll('[data-intake-field]')];
  let snapshot = null;
  let message = '';
  const currentInput = () => {
    const values = Object.fromEntries(fields.map(node => [node.dataset.intakeField,node.value]));
    const {confirmedQuestion,...context} = values;
    return {version:SYMBOLIC_INTAKE_VERSION,confirmed:true,privacyConsent:privacy.checked,locale:locale(),
      topic:topic.value,originalQuestion:questionNode.value,
      confirmedQuestion:confirmedQuestion.trim() || questionNode.value,fields:context};
  };
  const setStatus = key => {
    message = key;
    status.textContent = key ? local(notices[key] || notices.situation) : '';
    summary.hidden = !snapshot;
    summary.textContent = snapshot?.confirmedQuestion || '';
  };
  const invalidate = () => {
    if (!snapshot) return;
    snapshot = null;
    setStatus('edited');
  };
  panel.addEventListener('input',invalidate);
  questionNode.addEventListener('input',invalidate);
  q('[data-intake-confirm]').addEventListener('click',() => {
    try { snapshot = normalizeSymbolicIntake(currentInput());setStatus('ready'); }
    catch (error) { snapshot = null;setStatus(error.field); }
  });
  function translate() {
    for (const node of panel.querySelectorAll('[data-intake-label]')) node.textContent = local(labels[node.dataset.intakeLabel]);
    topicLabels.forEach((pair,index) => {topic.options[index+1].textContent=local(pair);});
    setStatus(message);
  }
  window.addEventListener('phios:localechange',translate);
  translate();
  return {
    requireConfirmed() {
      if (snapshot) {
        // Suggestion buttons may modify the question without dispatching an input event.
        try {
          const now = normalizeSymbolicIntake({...currentInput(),locale:snapshot.locale});
          if (JSON.stringify(now) === JSON.stringify(snapshot)) return snapshot;
        } catch {}
        invalidate();
      }
      setStatus(message || 'confirmation');
      q('[data-intake-confirm]').focus();
      return null;
    }
  };
}

