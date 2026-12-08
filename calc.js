/* 電卓：どの画面でも、右下の「電卓」ボタンで出し入れできる（四則・√・%・メモリ。評価関数は使わない） */
(function(){
var css='#kc-btn{position:fixed;right:14px;bottom:14px;z-index:9998;width:52px;height:52px;border-radius:50%;border:0;background:#1FA596;color:#fff;font-size:24px;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer}'+
'#kc{position:fixed;right:14px;bottom:76px;z-index:9999;width:260px;background:#1B2A41;border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.4);padding:10px;display:none;touch-action:none;user-select:none;font-family:inherit}'+
'#kc.on{display:block}#kc .h{display:flex;justify-content:space-between;align-items:center;color:#cfe;font-size:12px;padding:0 2px 6px;cursor:move}'+
'#kc .h b{cursor:pointer;font-size:16px;padding:0 6px}'+
'#kc .d{background:#e8f4f2;border-radius:8px;padding:6px 10px;text-align:right;margin-bottom:8px;min-height:62px}'+
'#kc .e{font-size:12px;color:#456;min-height:16px;overflow:hidden;white-space:nowrap}#kc .v{font-size:28px;font-weight:700;color:#1B2A41;overflow:hidden;white-space:nowrap}'+
'#kc .g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}'+
'#kc .g button{height:46px;border:0;border-radius:8px;font-size:18px;background:#2d4160;color:#fff;cursor:pointer}'+
'#kc .g button:active{filter:brightness(1.3)}#kc .g .o{background:#1FA596}#kc .g .f{background:#44566f;font-size:15px}#kc .g .c{background:#c0504d}#kc .g .z{grid-column:span 2}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var cur='0',acc=null,op=null,fresh=true,expr='',mem=0;
function fmt(n){if(!isFinite(n))return 'エラー';var s=String(parseFloat(n.toPrecision(12)));return s}
function num(){return parseFloat(cur)}
function calc(a,o,b){return o==='+'?a+b:o==='-'?a-b:o==='*'?a*b:o==='/'?(b===0?NaN:a/b):b}
var box=document.createElement('div');box.id='kc';
var keys=[['MC','f','mc'],['MR','f','mr'],['M+','f','m+'],['M-','f','m-'],
['C','c','C'],['⌫','f','bs'],['√','f','sq'],['÷','o','/'],
['7','','7'],['8','','8'],['9','','9'],['×','o','*'],
['4','','4'],['5','','5'],['6','','6'],['−','o','-'],
['1','','1'],['2','','2'],['3','','3'],['+','o','+'],
['±','f','neg'],['0','','0'],['.','','.'],['=','o','=']];
box.innerHTML='<div class="h"><span>電卓（ドラッグで移動）</span><b id="kc-x">×</b></div><div class="d"><div class="e" id="kc-e"></div><div class="v" id="kc-v">0</div></div><div class="g">'+keys.map(function(k){return '<button class="'+k[1]+'" data-k="'+k[2]+'">'+k[0]+'</button>'}).join('')+'</div>';
function show(){document.getElementById('kc-v').textContent=cur;document.getElementById('kc-e').textContent=expr+(mem?'  M':'')}
function press(k){
  if(/^[0-9]$/.test(k)){if(fresh||cur==='0'){cur=k;fresh=false}else if(cur.replace(/[-.]/g,'').length<14)cur+=k}
  else if(k==='.'){if(fresh){cur='0.';fresh=false}else if(cur.indexOf('.')<0)cur+='.'}
  else if(k==='bs'){if(!fresh&&cur.length>1&&cur!=='エラー')cur=cur.slice(0,-1);else if(!fresh)cur='0'}
  else if(k==='C'){cur='0';acc=null;op=null;fresh=true;expr=''}
  else if(k==='neg'){if(cur!=='0'&&cur!=='エラー')cur=cur[0]==='-'?cur.slice(1):'-'+cur}
  else if(k==='sq'){var x=num();cur=x<0?'エラー':fmt(Math.sqrt(x));fresh=true;expr='√'+fmt(x)}
  else if(k==='mc'){mem=0}else if(k==='mr'){cur=fmt(mem);fresh=true}
  else if(k==='m+'){mem+=num()||0;fresh=true}else if(k==='m-'){mem-=num()||0;fresh=true}
  else if(k==='='){if(op!==null&&acc!==null){var r=calc(acc,op,num());expr=fmt(acc)+' '+sym(op)+' '+fmt(num())+' =';cur=fmt(r);acc=null;op=null;fresh=true}}
  else{ // + - * /
    if(cur==='エラー'){return}
    if(op!==null&&acc!==null&&!fresh){var r2=calc(acc,op,num());acc=r2;cur=fmt(r2)}else acc=num();
    op=k;fresh=true;expr=fmt(acc)+' '+sym(k)}
  show()}
function sym(o){return o==='*'?'×':o==='/'?'÷':o==='-'?'−':'+'}
box.addEventListener('click',function(e){var b=e.target.closest('button');if(b&&b.dataset.k)press(b.dataset.k);if(e.target.id==='kc-x')box.classList.remove('on')});
document.addEventListener('keydown',function(e){if(!box.classList.contains('on'))return;var t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
  var k=e.key,m={'+':'+','-':'-','*':'*','/':'/','Enter':'=','=':'=','Backspace':'bs','Escape':'C','.':'.'};
  if(/^[0-9]$/.test(k)||m[k]){e.preventDefault();press(/^[0-9]$/.test(k)?k:m[k])}});
// ドラッグで移動
(function(){var dx,dy,on=false;var h=box.querySelector('.h');
  h.addEventListener('pointerdown',function(e){if(e.target.id==='kc-x')return;on=true;var r=box.getBoundingClientRect();dx=e.clientX-r.left;dy=e.clientY-r.top;h.setPointerCapture(e.pointerId)});
  h.addEventListener('pointermove',function(e){if(!on)return;box.style.left=Math.max(0,Math.min(innerWidth-box.offsetWidth,e.clientX-dx))+'px';box.style.top=Math.max(0,Math.min(innerHeight-box.offsetHeight,e.clientY-dy))+'px';box.style.right='auto';box.style.bottom='auto'});
  h.addEventListener('pointerup',function(){on=false})})();
var btn=document.createElement('button');btn.id='kc-btn';btn.title='電卓';btn.setAttribute('aria-label','電卓');btn.textContent='🧮';
btn.onclick=function(){box.classList.toggle('on')};
function ready(){document.body.appendChild(box);document.body.appendChild(btn);show()}
if(document.body)ready();else document.addEventListener('DOMContentLoaded',ready);
})();
