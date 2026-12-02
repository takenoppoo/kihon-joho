// Google スプレッドシートの「拡張機能 → Apps Script」に貼り付けるコード
// シート「登録」「回答」は自動で作られます
function sheet_(n,head){var ss=SpreadsheetApp.getActiveSpreadsheet(),s=ss.getSheetByName(n);if(!s){s=ss.insertSheet(n);s.appendRow(head)}return s}
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function fails_(n){return Number(CacheService.getScriptCache().get('f:'+n)||0)}
function fail_(n){CacheService.getScriptCache().put('f:'+n,String(fails_(n)+1),600)}
function doPost(e){
  var d=JSON.parse(e.postData.contents);
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(d.type==='reg'){
      var s=sheet_('登録',['日時','ユーザーID','ニックネーム','暗証(ハッシュ)','学年・身分','週の勉強時間(h)','定着度','負担感','集中','直近テスト点']);
      var v=s.getDataRange().getValues();
      for(var i=1;i<v.length;i++){if(v[i][2]===d.name){if(fails_(d.name)>=5)return out_({ok:0,err:'locked'});if(v[i][3]===d.pin)return out_({ok:1,uid:v[i][1]});fail_(d.name);return out_({ok:0,err:'used'})}}
      var uid='u'+Utilities.getUuid().slice(0,8);
      s.appendRow([d.t,uid,d.name,d.pin].concat(d.survey));
      return out_({ok:1,uid:uid});
    }
    if(d.type==='status'){
      var rg=sheet_('登録',['日時']).getDataRange().getValues(),wk=sheet_('週次',['日時']).getDataRange().getValues(),last=null,i2;
      for(i2=1;i2<rg.length;i2++){if(rg[i2][1]===d.uid)last=new Date(rg[i2][0])}
      for(i2=1;i2<wk.length;i2++){if(wk[i2][1]===d.uid&&(!last||new Date(wk[i2][0])>last))last=new Date(wk[i2][0])}
      return out_({ok:1,last:last?last.toISOString():null,now:new Date().toISOString()});
    }
    if(d.type==='week'){
      sheet_('週次',['日時','ユーザーID','ニックネーム','週の勉強時間(h)','定着度','負担感','集中','直近テスト点','調子の変化','勉強時間の変化','理由']).appendRow([d.t,d.uid,d.name].concat(d.survey));
      return out_({ok:1});
    }
    if(d.type==='post'){
      sheet_('事後',['日時','ユーザーID','ニックネーム','週の勉強時間(h)','定着度','負担感','集中','直近テスト点','勉強時間の増減','効率が上がった(5段階)','理由','続けたい(5段階)','困ったこと']).appendRow([d.t,d.uid,d.name].concat(d.survey));
      return out_({ok:1});
    }
    if(d.type==='login'){
      if(fails_(d.name)>=5)return out_({ok:0,err:'locked'});
      var s2=sheet_('登録',['日時']);var v2=s2.getDataRange().getValues();
      for(var k=1;k<v2.length;k++){if(v2[k][2]===d.name&&v2[k][3]===d.pin){var last=v2[k][0],w=sheet_('週次',['日時']).getDataRange().getValues();for(var m=1;m<w.length;m++){if(w[m][1]===v2[k][1]&&new Date(w[m][0])>new Date(last))last=w[m][0]}return out_({ok:1,uid:v2[k][1],last:new Date(last).toISOString()})}}
      fail_(d.name);return out_({ok:0});
    }
    if(d.type==='ans'){
      sheet_('回答',['日時','ユーザーID','ニックネーム','問題ID','正解(1)/不正解(0)','出典','BGM','効果音','速度']).appendRow([d.t,d.uid,d.name,d.qid,d.ok,d.src,d.bgm,d.sfx,d.spd]);
      return out_({ok:1});
    }
    if(d.type==='ev'){
      sheet_('操作',['日時','ユーザーID','ニックネーム','種類(study=学習資料/test=テスト/review/weak/audio=読み上げ)','内容','BGM','効果音','速度']).appendRow([d.t,d.uid,d.name,d.ev,d.val,d.bgm,d.sfx,d.spd]);
      return out_({ok:1});
    }
    return out_({ok:0});
  }finally{lock.releaseLock()}
}

// ===== 研究用の集計（スプレッドシートのメニュー「研究」→「集計を更新」） =====
function onOpen(){SpreadsheetApp.getUi().createMenu('研究').addItem('集計を更新','updateSummary').addToUi()}
function num_(v){var n=parseFloat(String(v));return isNaN(n)?'':n}
function day_(v){return v instanceof Date?Utilities.formatDate(v,'Asia/Tokyo','yyyy-MM-dd'):String(v).slice(0,10)}
function rows_(name){var s=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);return s?s.getDataRange().getValues().slice(1):[]}
function diff_(a,b){return (a===''||b==='')?'':Math.round((b-a)*100)/100}
// データから1人1行の表を作る（純粋な関数）
function buildSummary_(reg,wk,post,ans,ops){
  var head=['ニックネーム','学年・身分','登録日',
   '勉強時間(事前)','勉強時間(最新)','勉強時間の変化','定着度(事前)','定着度(最新)','定着度の変化','負担感(事前)','負担感(最新)','負担感の変化','集中(事前)','集中(最新)','集中の変化','テスト点(事前)','テスト点(最新)','テスト点の変化',
   '最新の出所','ふりかえり回数','事後回答',
   '解答数','正解率','正解率(前半)','正解率(後半)','正解率の変化',
   'ログイン日数','学習資料を開いた回数','テストを開いた回数','読み上げ回数','BGMオンの割合','効果音オンの割合'];
  var out=[head];
  reg.forEach(function(r){
    var uid=r[1],pre=[num_(r[5]),num_(r[6]),num_(r[7]),num_(r[8]),num_(r[9])];
    var mine=wk.filter(function(w){return w[1]===uid}).sort(function(a,b){return new Date(a[0])-new Date(b[0])});
    var p=post.filter(function(w){return w[1]===uid}).sort(function(a,b){return new Date(a[0])-new Date(b[0])});
    var last=null,src='なし';
    if(p.length){last=p[p.length-1];src='事後'}else if(mine.length){last=mine[mine.length-1];src='週次'}
    var cur=last?[num_(last[3]),num_(last[4]),num_(last[5]),num_(last[6]),num_(last[7])]:['','','','',''];
    var a=ans.filter(function(x){return x[1]===uid}).sort(function(x,y){return new Date(x[0])-new Date(y[0])});
    var n=a.length,ok=a.filter(function(x){return Number(x[4])===1}).length,k=Math.floor(n/3);
    var rate=function(arr){return arr.length?Math.round(arr.filter(function(x){return Number(x[4])===1}).length/arr.length*1000)/10:''};
    var r1=k>=5?rate(a.slice(0,k)):'',r2=k>=5?rate(a.slice(n-k)):'';
    var o=ops.filter(function(x){return x[1]===uid});
    var cnt=function(ev){return o.filter(function(x){return x[3]===ev}).length};
    var days={};o.filter(function(x){return x[3]==='login'}).forEach(function(x){days[day_(x[4])]=1});
    var share=function(i){return n?Math.round(a.filter(function(x){return Number(x[i])===1}).length/n*100):''};
    var row=[r[2],r[4],day_(r[0])];
    for(var i=0;i<5;i++){row.push(pre[i],cur[i],diff_(pre[i],cur[i]))}
    row.push(src,mine.length,p.length?'あり':'なし',n,n?Math.round(ok/n*1000)/10:'',r1,r2,diff_(r1,r2),
      Object.keys(days).length,cnt('study'),cnt('test'),cnt('audio'),share(6),share(7));
    out.push(row)});
  return out}
function updateSummary(){
  var t=buildSummary_(rows_('登録'),rows_('週次'),rows_('事後'),rows_('回答'),rows_('操作'));
  var ss=SpreadsheetApp.getActiveSpreadsheet(),s=ss.getSheetByName('集計')||ss.insertSheet('集計');
  s.clearContents();s.getRange(1,1,t.length,t[0].length).setValues(t);s.setFrozenRows(1);s.setFrozenColumns(1);
  s.getRange(1,1,1,t[0].length).setFontWeight('bold').setBackground('#e8f4f2');
  SpreadsheetApp.getActiveSpreadsheet().toast('集計を更新しました（'+(t.length-1)+'人）')}
