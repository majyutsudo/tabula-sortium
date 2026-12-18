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
// Social customs, auspicious days and recurring popular beliefs.
const CUSTOMS=[
 [
  "01-01",
  "元日・初詣",
  "日本・年中行事",
  "年初の参拝と祈願。お御籤で一年の運勢を占い、願いに応じた御守りなどを受ける習慣がある。",
  "https://www.japan.travel/en/japan-magazine/1812_newyear/",
  "日本政府観光局"
 ],
 [
  "01-02",
  "初夢",
  "日本・民間伝承",
  "年初の夢から新年の吉凶を読む習俗。「一富士二鷹三茄子」がよく知られる。初夢とする夜には諸説あり、ここでは正月二日に表示。",
  "https://intojapanwaraku.com/rock/culture-rock/65931/",
  "和樂web（日本の年中行事）"
 ],
 [
  "02-14",
  "ヴァレンタインデー",
  "欧米・現代風俗と民間伝承",
  "愛情や友情を伝える日。イギリスには名前を書いた紙を籤で引き、相手を占う習俗が伝わる。スコットランド国境地方には同じ名前が三回出ると結婚の予兆とする伝承もある。恋愛・縁結びを主題とする現代の占術にも関わる。",
  "https://www.folkengland.org/learning/resources/beginners-guides/48-british-folk-customs-from-plough-monday-to-hocktide/3372-valentines",
  "English Folk Dance and Song Society"
 ],
 [
  "03-14",
  "ホワイトデー",
  "日本・現代風俗",
  "ヴァレンタインデーへの返礼の贈り物をする日本発祥の習慣。歴史的な魔術祭ではないが、恋愛や関係性を主題に占う機会として掲載。",
  "https://www.japan.travel/en/us/blog/valentines-day-white-day-in-japan/",
  "日本政府観光局"
 ],
 [
  "07-07",
  "七夕",
  "日本・年中行事",
  "織姫と彦星の伝説にちなみ、短冊に願いを書いて笹竹に飾る習慣。ここでは新暦七月七日を表示し、月遅れ・旧暦で祝う地域もある。",
  "https://www.japan.travel/en/sg/story/tanabata-a-wish-upon-a-star/",
  "日本政府観光局"
 ],
 [
  "12-31",
  "大晦日・年越しの風習",
  "各地・民間伝承",
  "一年の終わりと新年への境目。新年の幸運を願う習俗や、年越しの予兆を読む伝承が世界各地に見られる。",
  "https://blogs.loc.gov/headlinesandheroes/2021/12/good-luck-in-the-new-year/",
  "米国議会図書館（歴史新聞資料）"
 ]
];
const LEAP=["02-29","うるう日・婚姻の風習","アイルランド・民間伝承","うるう年には女性から結婚を申し込めるとする伝承があり、二月二十九日に限る習俗も伝わる。歴史的な性別役割に由来する風習であり、現代の規範ではない。","https://blogs.loc.gov/headlinesandheroes/2024/02/leap-day/","米国議会図書館（歴史新聞資料）"];
const FRIDAY13=['13日の金曜日','欧米・民間伝承','不吉な日とする俗信が知られる一方、確実な起源は特定されていない。魔術や占いに関わる風俗的な節目として掲載。','https://blogs.loc.gov/folklife/2024/12/on-the-possible-origins-of-friday-the-thirteenth-metafolklore-fear-and-fun/','米国議会図書館・American Folklife Center'];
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
 const addFolk=(date,[name,kind,description,source,sourceLabel])=>rows.push({date,name,kind,description,source,sourceLabel,category:'folklore'});
 for(const [md,...record] of [...FOLK,...CUSTOMS])addFolk(year+'-'+md,record);
 if(year%4===0&&(year%100!==0||year%400===0))addFolk(year+'-'+LEAP[0],LEAP.slice(1));
 for(let month=0;month<12;month++)if(new Date(Date.UTC(year,month,13)).getUTCDay()===5)addFolk(year+'-'+String(month+1).padStart(2,'0')+'-13',FRIDAY13);
 return rows;
}
