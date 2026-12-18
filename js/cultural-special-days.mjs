// Selected Western Christian observances and documented European folk customs.
// Conventional Gregorian dates; not a comprehensive liturgical or historical calendar.
const CHURCH="https://www.churchofengland.org/liturgy/common-worship/calendar-and-date-easter-and-other-variable-dates";
const FIXED=[
 [
  "01-06",
  "公現祭",
  "キリストの顕現を祝う日。西方教会では東方の博士たちの訪問と結びつく。"
 ],
 [
  "01-21",
  "聖アグネス祭",
  "殉教者アグネスを記念する日。前夜の夢占いは民間伝承として別に掲載。"
 ],
 [
  "02-02",
  "キャンドルマス（聖燭祭）",
  "キリストの神殿奉献を記念する日。"
 ],
 [
  "03-25",
  "受胎告知祭",
  "天使ガブリエルによるマリアへの告知を記念する日。"
 ],
 [
  "06-24",
  "聖ヨハネ祭",
  "洗礼者ヨハネの誕生を記念する日。"
 ],
 [
  "09-29",
  "聖ミカエル祭",
  "ミカエルと諸天使を記念する日（英国国教会の暦）。"
 ],
 [
  "11-01",
  "諸聖人の日",
  "すべての聖人を記念する日。"
 ],
 [
  "11-02",
  "死者の日（万霊節）",
  "信仰のうちに亡くなった人々を記念する日。"
 ],
 [
  "11-30",
  "聖アンデレ祭",
  "使徒アンデレを記念する日。"
 ],
 [
  "12-24",
  "クリスマス前夜",
  "キリスト降誕祭の前夜。"
 ],
 [
  "12-25",
  "クリスマス（降誕祭）",
  "キリストの降誕を祝う日。"
 ]
];
const MOVABLE=[
 [
  -46,
  "灰の水曜日",
  "四旬節が始まる日。"
 ],
 [
  -7,
  "枝の主日",
  "復活祭前の日曜日。"
 ],
 [
  -2,
  "聖金曜日",
  "キリストの受難と死を記念する日。"
 ],
 [
  0,
  "復活祭（イースター）",
  "キリストの復活を祝う日。"
 ],
 [
  39,
  "昇天祭",
  "復活祭から39日後。キリストの昇天を記念する日。"
 ],
 [
  49,
  "聖霊降臨祭（ペンテコステ）",
  "復活祭から49日後。聖霊降臨を記念する日。"
 ]
];
const FOLK=[
 [
  "01-20",
  "聖アグネス祭前夜",
  "イギリス",
  "将来の結婚相手を夢に見るという伝承。キーツの詩『聖アグネス祭前夜』にも題材として描かれた。",
  "https://www.cambridge.org/core/books/abs/medievalist-traditions-in-nineteenthcentury-british-culture/winter-love-st-agnes-and-st-valentine/94A71D412C2A365E792492FEC2C0CE5A",
  "Clare Simmons（Cambridge University Press）"
 ],
 [
  "01-31",
  "聖ブリギッド祭前夜",
  "アイルランド",
  "家や農場の守護を願ってイグサなどで十字架を編む風習が伝わる。",
  "https://source.museum.ie/en-IE/Collections-Research/Folklife-Collections/Folklife-Collections-List-%281%29/Religion-and-Calendar-Customs/St-Brigid-s-Day",
  "アイルランド国立博物館"
 ],
 [
  "02-01",
  "聖ブリギッド祭・インボルクの節目",
  "アイルランド",
  "春の始まりを示す伝統的な季節の節目。聖ブリギッドへの信仰と家畜・家の守護にまつわる民間習俗が伝わる。",
  "https://source.museum.ie/en-IE/News/St-Brigids-Day-a-weaving-tradition-of-Celtic-ritu",
  "アイルランド国立博物館"
 ],
 [
  "04-30",
  "ワルプルギスの夜",
  "中部・北部ヨーロッパ",
  "五月祭前夜。魔女や霊が活動すると考えられた夜で、特にドイツではブロッケン山の魔女集会の伝説と結びつく。",
  "https://blog.oup.com/2017/04/witches-walpurgis-night/",
  "Owen Davies（Oxford University Press）"
 ],
 [
  "05-01",
  "五月祭・ベルテイン",
  "アイルランド",
  "夏の始まり。花や飾り枝を家の周囲に置き、家や家畜の幸運と守護を願った伝承がある。",
  "https://source.museum.ie/en-IE/Collections-Research/Folklife-Collections/Folklife-Collections-List-%281%29/Religion-and-Calendar-Customs/May-Day",
  "アイルランド国立博物館"
 ],
 [
  "06-23",
  "聖ヨハネ祭前夜",
  "アイルランド・ヨーロッパ",
  "夏至に近い季節の祝い。篝火を焚き、幸運や収穫を願う風習が伝わる。天文学上の夏至とは別の日。",
  "https://www.ulsterfolkmuseum.org/stories/st-johns-eve",
  "アルスター民俗博物館"
 ],
 [
  "08-01",
  "ルーナサ（ルグナサ）",
  "アイルランド",
  "収穫期の始まりを示す節目。地方によって七月最後の日曜日や八月最初の日曜日に祝われたため、ここでは季節の目安として八月一日に表示する。",
  "https://source.museum.ie/en-IE/Collections-Research/Folklife-Collections/Folklife-Collections-List-%281%29/Religion-and-Calendar-Customs/Seasonal-festivals/Autumn",
  "アイルランド国立博物館"
 ],
 [
  "10-31",
  "ハロウィン",
  "アイルランド・英米圏",
  "諸聖人の日前夜。死者や霊への伝承、結婚相手を占う遊びなどが記録されている。",
  "https://blogs.loc.gov/catbird/2015/10/century-old-tricks-for-finding-your-true-love-on-halloween/",
  "米国議会図書館（1914年の新聞資料）"
 ],
 [
  "11-01",
  "サウィン",
  "アイルランド",
  "伝統的な冬の始まり。主な祝いは前夜に行われ、死者への伝承や結婚占いが見られた。現代魔術のサバトとしての説明とは区別する。",
  "https://source.museum.ie/en-IE/Collections-Research/Folklife-Collections/Folklife-Collections-List-%281%29/Religion-and-Calendar-Customs/Hallowe-en-Samhain",
  "アイルランド国立博物館"
 ],
 [
  "11-29",
  "聖アンデレ祭前夜（アンジェイキ）",
  "ポーランド",
  "未来の結婚相手などを占う夕べ。蝋を水に垂らして形を読むなどの占いが伝わる。",
  "https://pb.edu.pl/sjo/en/learning-polish/poland-and-poles/andrzejki/",
  "ビャウィストク工科大学"
 ]
];
const DAY=86400000;
const shift=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
// Gregorian ecclesiastical computus (not the astronomical full moon).
export function westernEaster(year){
 if(!Number.isInteger(year)||year<1900||year>2100)return null;
 const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
 const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
 const n=h+l-7*m+114,month=Math.floor(n/31),day=n%31+1;
 return year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
export function culturalSpecialDays(year){
 const easter=westernEaster(year);if(!easter)return [];
 const religion=(date,name,description)=>({date,name,description,category:'religion',kind:'西方教会',source:CHURCH,sourceLabel:'英国国教会 Common Worship・教会暦'});
 const rows=FIXED.map(([md,name,desc])=>religion(year+'-'+md,name,desc));
 for(const [offset,name,desc] of MOVABLE)rows.push(religion(shift(easter,offset),name,desc));
 for(const [md,name,kind,description,source,sourceLabel] of FOLK)rows.push({date:year+'-'+md,name,kind,description,source,sourceLabel,category:'folklore'});
 return rows;
}
