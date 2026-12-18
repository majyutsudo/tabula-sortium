// Ancient Roman calendar reference dates and a modern astronomical date proxy
// for the Athenian month-end Deipnon. These are not reconstructed ancient dates.
const ROMAN=[
 ['02-15','ルペルカリア','古代ローマの浄化・豊穣に関わる祭り。','https://academic.oup.com/edited-volume/61673/chapter-abstract/549651851','Oxford Classical Dictionary：Lupercalia'],
 ['04-28','フローラリア（初日）','花と開花の女神フローラの祭り。','https://academic.oup.com/edited-volume/61673/chapter-abstract/548938643','Oxford Classical Dictionary：Flora'],
 ['12-17','サトゥルナリア（初日）','農耕の神サトゥルヌスの祭り。','https://academic.oup.com/edited-volume/61673/chapter-abstract/550497338','Oxford Classical Dictionary：Saturnalia']
];
export function deityDaysForYear(year,newMoons){
 return [
  ...ROMAN.map(([date,name,description,source,sourceLabel])=>({name,date:year+'-'+date,category:'deity',kind:'古代ローマの祭儀',description:description+' 古代ローマ暦の月日を現行暦の同じ月日に置いた参照日で、歴史上の日付の換算ではありません。',source,sourceLabel})),
  ...newMoons.filter(e=>e.angle===0).map(e=>({name:'ヘカテのデイプノン（目安）',date:e.date,category:'deity',kind:'古代ギリシア・現代復興祭儀',description:'古代アテナイの月末にヘカテへ供物を捧げる祭儀に由来。現代の参照日として天文学上の新月が起こる暦日に表示します。古代の月暦を復元した日付ではなく、現代の祭儀の日取りも伝統によって異なります。',source:'https://www.hellenion.org/festivals/hekates-deipnon/',sourceLabel:'Hellenion：Hekate’s Deipnon（現代の復興祭儀）'}))
 ];
}
