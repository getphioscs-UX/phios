
const major=['愚者','魔术师','女祭司','皇后','皇帝','教皇','恋人','战车','力量','隐士','命运之轮','正义','倒吊人','死神','节制','恶魔','高塔','星星','月亮','太阳','审判','世界'];
const suits={WANDS:'权杖',CUPS:'圣杯',SWORDS:'宝剑',PENTACLES:'星币'};
const ranks={ACE:'一',TWO:'二',THREE:'三',FOUR:'四',FIVE:'五',SIX:'六',SEVEN:'七',EIGHT:'八',NINE:'九',TEN:'十',PAGE:'侍从',KNIGHT:'骑士',QUEEN:'王后',KING:'国王'};
export function tarotCardNameZh(card) {
  const [,family,rank]=String(card.cardId||'').split('-');
  if(family==='MAJOR')return major[Number(rank)]||card.canonicalTitle;
  return suits[family]&&ranks[rank]?suits[family]+ranks[rank]:card.canonicalTitle;
}

