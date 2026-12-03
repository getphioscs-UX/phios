const headings = {
  "TAROT": [
    [
      "Your Question",
      "你的问题"
    ],
    [
      "Your Present Situation",
      "你目前的处境"
    ],
    [
      "Reading Overview",
      "阅读概览"
    ],
    [
      "Your Tarot Spread",
      "你的牌阵"
    ],
    [
      "Individual Card Reading",
      "逐牌解读"
    ],
    [
      "How the Cards Connect",
      "牌与牌的关系"
    ],
    [
      "The Central Dilemma",
      "核心困扰"
    ],
    [
      "Blind Spots & Resources",
      "盲点与资源"
    ],
    [
      "Your Available Choices",
      "你可以考虑的选择"
    ],
    [
      "Your Next Steps",
      "你的下一步"
    ],
    [
      "Sources & Follow-up",
      "来源与追问"
    ]
  ],
  "I_CHING": [
    [
      "Your Question",
      "你的问题"
    ],
    [
      "Your Reality",
      "你的现实处境"
    ],
    [
      "Reading Summary",
      "阅读摘要"
    ],
    [
      "Your Hexagram",
      "你的卦象"
    ],
    [
      "Primary Hexagram",
      "本卦"
    ],
    [
      "Inner & Outer Conditions",
      "内外条件"
    ],
    [
      "Changing Lines",
      "变爻"
    ],
    [
      "Relating Hexagram",
      "之卦"
    ],
    [
      "Dynamics of Change",
      "变化关系"
    ],
    [
      "Timing & Readiness",
      "时机与准备"
    ],
    [
      "Choices & Consequences",
      "选择与后果"
    ],
    [
      "Practical Direction",
      "现实行动方向"
    ],
    [
      "Classical References",
      "原典出处"
    ],
    [
      "Follow-up",
      "报告追问"
    ]
  ]
};
const descriptions = {
  "TAROT": [
    [
      "Original and confirmed wording",
      "原题与确认题"
    ],
    [
      "Relevant circumstances reviewed with you",
      "与你核对的相关处境"
    ],
    [
      "A concise answer to the question",
      "简要回应你的问题"
    ],
    [
      "The cards and their positions",
      "牌面与实际牌位"
    ],
    [
      "What each position suggests for your situation",
      "每个牌位对当前处境的启发"
    ],
    [
      "Patterns across the spread",
      "牌阵中的关联"
    ],
    [
      "The decision or tension to consider",
      "需要面对的决定或矛盾"
    ],
    [
      "What to check and resources you can use",
      "待核对事项与可用资源"
    ],
    [
      "Options and trade-offs",
      "可行选择及取舍"
    ],
    [
      "Practical actions and checks",
      "可执行的行动与核对"
    ],
    [
      "Sources and four report questions",
      "来源及四次报告追问"
    ]
  ],
  "I_CHING": [
    [
      "Original and confirmed wording",
      "原题与确认题"
    ],
    [
      "Relevant circumstances reviewed with you",
      "与你核对的相关处境"
    ],
    [
      "A concise answer to the question",
      "简要回应你的问题"
    ],
    [
      "The original six lines",
      "原起卦六爻"
    ],
    [
      "Meaning of the primary figure",
      "本卦的含义"
    ],
    [
      "Conditions within and around the situation",
      "处境的内外条件"
    ],
    [
      "The actual moving lines, if present",
      "实际变爻，如有"
    ],
    [
      "The resulting figure, if present",
      "实际之卦，如有"
    ],
    [
      "How the conditions may change",
      "条件如何变化"
    ],
    [
      "Readiness and check-in points",
      "准备程度与复核节点"
    ],
    [
      "Options and possible consequences",
      "选择及可能后果"
    ],
    [
      "Practical actions and checks",
      "可执行的行动与核对"
    ],
    [
      "Admitted classical sources",
      "已准入的原典来源"
    ],
    [
      "Four questions about this report",
      "围绕本报告的四次追问"
    ]
  ]
};

const states = new WeakMap();
export function clearSymbolicReportPreview(host) {
  states.get(host)?.node.remove();
  states.delete(host);
}
export function renderSymbolicReportPreview(host,{method,locale,reading,intake,figure}) {
  if(!host||!reading||!intake)return;
  let state=states.get(host);
  if(state?.reading!==reading){
    clearSymbolicReportPreview(host);
    const node=document.createElement('section');
    node.className='cx-card';
    node.dataset.symbolicReportPreview='';
    host.append(node);
    state={node,reading,open:false,language:null};
    states.set(host,state);
  }
  const zh=locale==='zh-Hans',t=(en,cn)=>zh?cn:en;
  const node=state.node;
  node.replaceChildren();
  const add=(parent,tag,text)=>{const child=document.createElement(tag);child.textContent=text;parent.append(child);return child;};
  const tarot=method==='TAROT';
  add(node,'h2',tarot?t('PHI OS — Personalised Tarot Reading','PHI OS — 塔罗个性化解读'):t('PHI OS — Personalised I Ching Reading','PHI OS — 易经个性化解读'));
  const price=tarot?'RM19':'RM39',count=headings[method].length;
  add(node,'p',t(price+' · '+count+' Chapters · Private PDF · 4 Follow-up Questions',price+' · '+count+' 节 · 私人 PDF · 4 次追问'));
  add(node,'p',t('The online basic reading uses your confirmed question and symbolic result. The full background is kept on this page and was not used to generate this reading.','在线基础阅读使用确认题与象征结果。完整背景只留在本页，未用于生成本次阅读。'));
  add(node,'p',t('The personalised report will use this same result and the background you authorise.','个性化报告将沿用本次结果，并结合你授权使用的背景。'));
  const chapters=add(node,'ol','');
  headings[method].forEach((pair,index)=>add(chapters,'li',pair[zh?1:0]+' · '+descriptions[method][index][zh?1:0]));
  const review=add(node,'details','');
  review.open=state.open;
  review.addEventListener('toggle',()=>{state.open=review.open;});
  add(review,'summary',t('Review report details','核对报告资料'));
  const field=(title,text)=>{add(review,'h4',title);add(review,'p',text);};
  field(t('Original question','原题'),intake.originalQuestion);
  field(t('Confirmed question','确认题'),intake.confirmedQuestion);
  add(review,'h4',t('Confirmed background on this page','本页已确认背景'));
  const details=add(review,'dl','');
  const keys={situation:['Situation','处境'],people:['People','人物'],events:['Events','事件'],choices:['Choices','选择'],constraints:['Constraints and resources','限制与资源'],concern:['Goal','目标'],deadline:['Deadline','期限']};
  for(const [key,pair] of Object.entries(keys))if(intake.fields[key]){
    add(details,'dt',t(...pair));add(details,'dd',intake.fields[key]);
  }
  add(review,'h4',t('Fixed result','已固定结果'));
  const evidence=add(review,'ul','');
  figure.forEach(value=>add(evidence,'li',value));
  const label=add(review,'label',t('Report language','报告语言')+' ');
  const select=add(label,'select','');
  for(const [id,name] of [['en',t('English','英文')],['zh-Hans',t('Simplified Chinese','简体中文')]]){
    const option=add(select,'option',name);option.value=id;
  }
  select.value=state.language||locale;
  select.addEventListener('change',()=>{state.language=select.value;});
  field(t('Total when available','开放后的总额'),price);
  add(review,'p',t('Background is not sent or stored with your account. If you leave this page, enter and confirm it again. Checkout opens once secure context recovery and private delivery are available.','背景不会发送或保存到账户。如果离开本页，请重新输入并确认。安全恢复背景及私人交付可用后才会开放结账。'));
  const checkout=add(review,'button',t('Checkout unavailable','结账暂未开放'));
  checkout.type='button';checkout.disabled=true;
}

