// Ancient Roman fixed-date festivals, using conventional month/day reference dates.
const ROMAN=[
 ['02-15','ルペルカリア','古代ローマの浄化・豊穣に関わる祭り。','https://academic.oup.com/edited-volume/61673/chapter-abstract/549651851','Oxford Classical Dictionary：Lupercalia'],
 ['04-01','ウェネラリア（ウェヌス祭）','愛と美の女神ウェヌスを、そのウェルティコルディア（心を変える者）の姿で讃える祭り。フォルトゥナ・ウィリリスへの祭儀も行われた。','https://www.cambridge.org/core/books/cambridge-companion-to-the-roman-republic/women-in-the-roman-republic/ED42DDD4C5B9428A7019760DB6324658','Cambridge Companion to the Roman Republic：Women in the Roman Republic（オウィディウス『祭暦』4.133–162参照）'],
 ['04-28','フローラリア（初日）','花と開花の女神フローラの祭り。','https://academic.oup.com/edited-volume/61673/chapter-abstract/548938643','Oxford Classical Dictionary：Flora'],
 ['05-15','メルクラリア（メルクリウス祭）','商業・旅・伝達を司るメルクリウスの祭り。神殿の奉献記念日で、商人が供物を捧げ、商売の繁栄を祈った。','https://archeologia.unipv.eu/letstalkaboutthemuseum/may-15-the-feast-of-mercury/','パヴィア大学考古学博物館：5月15日、メルクリウスの祭日（オウィディウス『祭暦』5.663以下参照）'],
 ['06-09','ウェスタリア（ウェスタ祭）','聖なる炉火の女神ウェスタの祭り。6月に行われた一連の祭儀のうち、6月9日を代表日として表示する。','https://www.theoi.com/Text/OvidFasti6.html','オウィディウス『祭暦』6.249以下（J. G. Frazer訳）'],
 ['08-13','ネモラリア（ディアナ祭）','ネミ湖畔の聖所で女神ディアナを讃える祭り。花冠を着けた女性たちが松明を手に行列したとされる。現在もネミでは歴史的な祭りの再現が行われる。','https://sabap-rm-met.beniculturali.it/getFile.php?id=3981','イタリア文化財監督局：Nemoralia — Le Idi di Diana（2019年）'],
 ['12-17','サトゥルナリア（初日）','農耕の神サトゥルヌスの祭り。','https://academic.oup.com/edited-volume/61673/chapter-abstract/550497338','Oxford Classical Dictionary：Saturnalia']
];
export function deityDaysForYear(year){
 return ROMAN.map(([date,name,description,source,sourceLabel])=>({name,date:year+'-'+date,category:'deity',kind:'古代ローマの祭儀',description:description+' 古代ローマ暦の月日を現行暦の同じ月日に置いた参照日で、歴史上の日付の換算ではありません。',source,sourceLabel}));
}
