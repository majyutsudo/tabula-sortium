// NASA Eclipse Web Site annual tables: greatest eclipse in UT, rounded to minutes.
// Coverage refers to UT years, not the observer's local civil year.
const DATA={
 2026:[['02-17T12:12','金環日食'],['03-03T11:34','皆既月食'],['08-12T17:46','皆既日食'],['08-28T04:13','部分月食']],
 2027:[['02-06T16:00','金環日食'],['02-20T23:13','半影月食'],['07-18T16:03','半影月食'],['08-02T10:07','皆既日食'],['08-17T07:14','半影月食']],
 2028:[['01-12T04:13','部分月食'],['01-26T15:08','金環日食'],['07-06T18:20','部分月食'],['07-22T02:55','皆既日食'],['12-31T16:52','皆既月食']],
 2029:[['01-14T17:13','部分日食'],['06-12T04:05','部分日食'],['06-26T03:22','皆既月食'],['07-11T15:36','部分日食'],['12-05T15:03','部分日食'],['12-20T22:42','皆既月食']],
 2030:[['06-01T06:28','金環日食'],['06-15T18:33','部分月食'],['11-25T06:50','皆既日食'],['12-09T22:28','半影月食']]
};
export function eclipseDaysForYear(year,zone){
 const fmt=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',...(zone?{timeZone:zone}:{})});
 return Object.entries(DATA).flatMap(([y,rows])=>rows.map(([iso,name])=>{
  const time=Date.parse(y+'-'+iso+':00Z');
  return {name,time,date:fmt.format(time),category:'astronomy',kind:'日食・月食',description:'地球全体での最大食の時刻（NASA公表値、分単位）。観測地点での見え方や可視性は出典の地図・資料を参照してください。収録範囲：2026～2030年（世界時）。',source:'https://eclipse.gsfc.nasa.gov/OH/OH'+y+'.html',sourceLabel:'NASA・日食月食暦 '+y};
 })).filter(e=>e.date.startsWith(year+'-'));
}
