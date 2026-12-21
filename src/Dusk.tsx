import { useId } from 'react'

// One continuous landscape, with unique paint IDs when a book has several cards.
export function Dusk(){
  const id=useId().replace(/:/g,'')
  const paint=(name:string)=>'url(#'+id+name+')'
  return <svg className="dusk" viewBox="0 0 420 180" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id={id+'light'} cx=".79" cy=".53" r=".69">
        <stop stopColor="#ffbf93"/><stop offset=".26" stopColor="#df96ab"/><stop offset=".6" stopColor="#776cc4"/><stop offset="1" stopColor="#48438d"/>
      </radialGradient>
      <linearGradient id={id+'lake'} x2="0" y2="1"><stop stopColor="#ffc7a1"/><stop offset="1" stopColor="#847acd"/></linearGradient>
      <linearGradient id={id+'veil'}><stop stopColor="#282665" stopOpacity=".74"/><stop offset=".62" stopColor="#2a245e" stopOpacity="0"/></linearGradient>
      <path id={id+'pine'} d="M0 0 -2 7 -1 6 -4 12 -2 11 -6 19 -1 18 -1 22 1 22 1 18 6 19 2 11 4 12 1 6 2 7Z"/>
    </defs>
    <path fill={paint('light')} d="M0 0H420V180H0Z"/>
    <g fill="#fff5dd">{[[205,20],[261,39],[370,18],[406,49],[304,27],[228,67],[393,28],[175,51],[167,12],[245,22],[334,15]].map(([x,y],i)=><circle key={x} cx={x} cy={y} r={i%3===0?1.15:.7}/>)}
      <path d="M282 17l1 5 4 1-4 1-1 5-1-5-4-1 4-1zM383 46l.9 3 3 .9-3 .9-.9 3-.9-3-3-.9 3-.9z"/>
    </g>
    <ellipse cx="330" cy="84" rx="37" ry="38" fill="#ffdfae" opacity=".23"/>
    <ellipse cx="330" cy="84" rx="29" ry="30" fill="#fff1c7"/>
    <path fill="#bc81ab" d="M100 114L232 91 259 96 298 81 344 104 385 72 420 82V180H100Z"/>
    <path fill="#896eb1" d="M55 90Q122 73 177 90T247 95L281 104 309 97 335 108 383 87 420 91V180H55Z"/>
    <path fill="#655da4" d="M0 89L86 71 203 106 242 93 276 111 314 118 365 105 420 75V180H0Z"/>
    <path fill={paint('lake')} d="M230 118H406V178H230Z"/>
    <path stroke="#ffedcd" strokeLinecap="round" opacity=".74" d="M314 120h30m-24 3h12m-25 3h34m-16 4h26m-39 4h26m-10 4h8m-23 4h30m-11 6h28"/>
    <path fill="#49498e" d="M0 94Q105 71 175 103T300 121L278 126 311 128 215 151H0ZM420 84L374 110 345 119 391 120 358 126 420 139Z"/>
    <g fill="#343772">
      <path d="M0 98Q95 86 170 115T326 147L270 153 374 180H0ZM420 105L396 119 348 135 390 136 357 147 420 160Z"/>
      {[[212,108],[225,114],[233,120],[400,97],[414,83],[389,109],[244,123],[203,102]].map(([x,y])=><use key={x} href={'#'+id+'pine'} x={x} y={y}/>)}
    </g>
    <path fill="#252957" d="M0 129Q120 103 224 153T420 142V180H0Z"/>
    <path fill={paint('veil')} d="M0 0H420V180H0Z"/>
  </svg>
}
