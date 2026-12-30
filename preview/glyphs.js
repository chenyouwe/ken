// All icons, faction insignia and HUD pictograms are inline vectors.
const grad=(id,stops)=>'<linearGradient id="'+id+'" x1="0" x2=".32" y1="0" y2="1">'+stops.map(([offset,color])=>'<stop offset="'+offset+'" stop-color="'+color+'"/>').join('')+'</linearGradient>'
export const symbols=`<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs>
${grad('alloy',[[0,'#fcffff'],[.4,'#d4efff'],[.51,'#a3c6e7'],[.52,'#668fbb'],[1,'#aacfe9']])}
${grad('frost',[[0,'#fff'],[.38,'#9dfdff'],[.62,'#39d8ff'],[1,'#308fff']])}
${grad('cobalt',[[0,'#4bd7ff'],[.5,'#2069e7'],[1,'#10246b']])}
${grad('sun',[[0,'#fffee0'],[.31,'#ffe58d'],[.67,'#ffab42'],[1,'#a14512']])}
${grad('lilac',[[0,'#fff'],[.4,'#dbcaff'],[1,'#8f6fff']])}
</defs></svg>`
const svg=(body,box='0 0 48 48')=>'<svg viewBox="'+box+'" aria-hidden="true">'+body+'</svg>'
const fill=(d,c='url(#alloy)')=>'<path fill="'+c+'" d="'+d+'"/>'
const stroke=(d,c='currentColor',w=1.6)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linejoin="round"/>'
const reflect=(shapes,n=48)=>shapes+'<g transform="translate('+n+',0) scale(-1,1)">'+shapes+'</g>'
export const crest=svg(`
<circle cx="44" cy="38" r="33" fill="#07162c" stroke="#6199c5"/>
<circle cx="44" cy="38" r="29" fill="url(#cobalt)" stroke="#7cfbff" stroke-width="2" stroke-dasharray="34 5 4 6"/>
<path fill="#0a1b43" stroke="#537cce" d="M44 7 68 22V50L44 72 20 50V22Z"/>
${reflect(fill('M42 63 12 31 1 12 33 26 37 34 15 23 20 30 36 38 40 47 29 41Z')+fill('M43 12 30 31 42 54 37 29 43 23Z','url(#frost)')+fill('M38 7 18 13 24 14Z','#e2ffff')+fill('M41 66 25 57 42 71Z','#91eaff'),88)}
${fill('M44 26 49 33 44 51 39 33Z','#c7ffff')}`,'0 0 88 78')
// Restrained line set for the campaign interface.
const fine=d=>svg('<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.4"/>','0 0 24 24')
export const ledger=[
 fine('M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M5 20v-2a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v2'),
 fine('M12 3l8 4.5v9L12 21l-8-4.5v-9zM9 9h6M9 12h6M12 9v7'),
 fine('M13 3L5.5 13.5H11L10 21l8-11h-5.5z'),
 fine('M12 21V8M12 8c0-3 1-4 0-5-1 1 0 2 0 5M12 12c-3 0-4.500-1.500-4.500-4.200 3 0 4.500 1.500 4.500 4.200zM12 12c3 0 4.500-1.500 4.500-4.200-3 0-4.500 1.500-4.500 4.200zM12 17c-3 0-4.500-1.500-4.500-4.200 3 0 4.500 1.500 4.500 4.200zM12 17c3 0 4.500-1.500 4.500-4.200-3 0-4.500 1.500-4.500 4.200z')
]
export const emblem=svg('<path d="M24 4L44 24 24 44 4 24z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M24 13L35 24 24 35 13 24z" fill="currentColor"/><path d="M24 0V9M24 39V48M0 24H9M39 24H48" stroke="currentColor" stroke-width="1.5"/>')
export const currency=[
 svg(fill('M4 42V35L17 27H31L44 35V42Z','url(#cobalt)')+fill('M5 36 17 28 22 38 16 36 10 42H4ZM43 36 31 28 26 38 32 36 38 42H44Z')+fill('M13 8 23 3 35 8 36 17 29 26H19L12 17Z','url(#alloy)')+fill('M12 12H36L32 18 21 20 13 17Z','#0a376e')+stroke('M15 14H30','#7dfcff',3)),
 svg(fill('M24 1 43 11 45 34 24 47 3 35 3 13Z','url(#sun)')+fill('M24 6 39 15V32L24 40 9 32V15Z','#a26019')+stroke('M27 12 16 21V29L23 34 34 28M34 18H22L18 23 23 27H31','#ffe798',4)),
 svg(fill('M11 22 29 1 23 18 43 14 14 48 21 27Z','url(#frost)')+fill('M21 27 36 19 14 48Z','#00bcca')+fill('M5 22 25 1 15 21Z','#81ffee')),
 svg(fill('M3 18 14 6 34 6 45 18 24 44Z','url(#lilac)')+fill('M15 18H33L24 44Z','#855bfa')+fill('M14 6 24 7 15 18 3 18ZM24 7 33 18 15 18Z','#f2f0ff')+fill('M33 18 45 18 24 44Z','#ac83ff'))
]
const paths={
 award:'M7 3H17V10A5 5 0 0 1 7 10ZM7 5H3V7A4 4 0 0 0 7 11M17 5H21V7A4 4 0 0 1 17 11M12 15V19M8 21H16',
 mail:'M2 5H22V19H2ZM2 5L12 13 22 5M2 19L8 11M22 19L16 11',
 tune:'M2 6H8M12 6H22M2 12H14M18 12H22M2 18H6M10 18H22M8 4H12V8H8ZM14 10H18V14H14ZM6 16H10V20H6Z',
 plus:'M4 12H20M12 4V20', minus:'M4 12H20',
 aim:'M4 12A8 8 0 1 0 20 12A8 8 0 1 0 4 12M12 1V7M12 17V23M1 12H7M17 12H23M10 12H14',
 eye:'M2 8V3H7M17 3H22V8M2 16V21H7M17 21H22V16M4 12Q12 2 20 12Q12 22 4 12ZM10 12A2 2 0 1 0 14 12A2 2 0 1 0 10 12',
 back:'M5 12H20M12 4L4 12 12 20',
 cube:'M2 6 12 1 22 6 12 12ZM2 6V17L12 23 22 17V6M12 12V23',
 timer:'M12 4A9 9 0 1 0 12.1 4M12 7V13L16 15M9 1H15',
 right:'M6 6L12 12 6 18M13 6L19 12 13 18',
 scan:'M2 9V3H8M16 3H22V9M2 15V21H8M16 21H22V15M0 12H24M6 9L12 6 18 9M6 15L12 18 18 15',
 warehouse:'M2 19V11L9 15V10L16 14V5H20V19ZM5 8H12M8 5H13'
}
export const icon=n=>svg(stroke(paths[n]),'0 0 24 24')
const accent='#72f7ff',indigo='#305585'
export const tabs=[
 svg(`<g transform="rotate(-29 24 24)"><circle cx="24" cy="24" r="15.8" fill="url(#alloy)"/>${fill('M9 19 13 14 23 13 26 17 20 20 20 25 14 28ZM30 10 39 19 36 24 32 29 27 29 31 20 26 15Z',indigo)}${stroke('M9 18C-13 24 11 32 38 25Q50 21 39 18','#07192c',5)}${stroke('M9 18C-13 24 11 32 38 25Q50 21 39 18',accent,2.8)}${stroke('M12 36Q23 42 34 32',indigo,2)}</g>`),
 svg(fill('M2 36V23L10 18V34L15 31V10L27 4V32L32 35V16L40 20V35L46 38 24 46Z')+fill('M20 14 26 11V38L20 34ZM31 22 37 25V34L31 33ZM4 26 9 23V34L4 36Z',indigo)+stroke('M22 15V32M11 14V8M31 12V8',accent,2)),
 svg(reflect(fill('M23 1 13 22 3 32 1 41 15 35 21 25Z')+fill('M20 15 14 31 7 35Z',indigo)+fill('M22 29 17 37 22 45Z',accent))+fill('M24 1 27 23 24 30 21 23Z','url(#frost)')),
 svg(`<circle fill="url(#frost)" cx="24" cy="24" r="6"/>`+[0,60,120].map(a=>`<ellipse cx="24" cy="24" rx="8" ry="22" fill="none" stroke="url(#alloy)" stroke-width="2.8" transform="rotate(${a} 24 24)"/>`).join('')+'<circle cx="41" cy="14" r="3.5" fill="#8fffff"/>'),
 svg(fill('M3 13L24 3 45 13 24 23ZM3 16 22 26V46L3 36ZM26 26 45 16V36L26 46Z')+fill('M10 14 24 8 37 14 24 20ZM8 24 18 29V38L8 33ZM30 29L40 24V33L30 38Z',indigo)+stroke('M14 18 34 8 M30 31L40 26',accent,2.3))
]
// Isometric dock schematic for the task monitor.
export function schematic(){
 let d='<g transform="translate(54 51) rotate(-17)">'
 for(let r of [22,34,46,53])d+='<ellipse rx="'+r+'" ry="'+.48*r+'" cy="11" stroke="#62efff" stroke-width=".6" fill="#084880" stroke-dasharray="6 2 17 2" opacity=".54"/>'
 d+=fill('M-45 -10 31 -13 46 9 40 17 -35 20 -45 7Z','#0a2e5f')
 for(let a of [-1,1]){
   if(a===1)d+=fill('M-36 -4 -8 -9 39 3 -21 8 -33 4 -17 1Z','url(#alloy)')+stroke('M-29 -3L18 2','#18abff',2)
   for(let j=0;j<6;j++){
     d+='<g transform="translate('+(j*13-37+a*4)+' '+(a*13)+')">'+fill('M-5 7V-5L0 -16 6 -13V4Z','url(#cobalt)')+stroke('M-5 7V-5L0 -16 6 -13V4L-5 7','#99faff',1)+stroke('M-4 -5L6 -8','#bfffff',2)+'</g>'
   }
 }
 d+=stroke('M-44 17L39 17M-44 20L22 20','#97faff',1.4)+'</g>'
 return svg(d,'0 0 108 96')
}

// Axial cutaway of the drive coils on the ship upgrade panel.
export function drive(){
 let d='<g transform="translate(54 48) rotate(-24)">'
 d+=stroke('M-54 -26H32L48 -10V25H-49M-55 0H55M-42 31H21','#358fff',.7)
 d+=fill('M-52 -1 -20 -12 17 -8 14 9 -24 9Z','url(#frost)')
 for(let i=0;i<7;i++){
    const x=39-i*9, r=[11,17,22,14,17,20,24][i]
    d+='<ellipse cx="'+x+'" rx="'+r*.38+'" ry="'+r+'" fill="url(#cobalt)" stroke="#7ae9ff" stroke-width="1.5"/>'
    for(let k of [-1,1])d+=stroke('M'+(x-7)+' '+(k*r*.65)+'h10',i===2?'#ffba60':'#6defff',2)
 }
 d+=fill('M-14 -24 -38 -18 -38 18 -14 24Q-4 0 -14 -24Z','url(#cobalt)')
 for(let i=0;i<3;i++)d+='<ellipse cx="-36" rx="'+(9-i*2.5)+'" ry="'+(19-i*4)+'" stroke="#b6ffff" stroke-width="1.8" fill="'+['#133579','#32aaff','#baffff'][i]+'"/>'
 d+=stroke('M-60 0H-34M-54 -5H-33M-54 5H-35','#8cffff',2)+'</g>'
 return svg(d,'0 0 108 96')
}
