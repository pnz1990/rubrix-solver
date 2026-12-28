const paths={
 history:'<path d="M3 11a9 9 0 1 1 2.6 7.3M3 5v6h6M12 7v5l3.5 2"/>',
 guide:'<circle cx="12" cy="12" r="9.3"/><path d="m10 8.5 5.5 3.5-5.5 3.5Z" fill="currentColor" stroke-width="1"/>',
 video:'<rect x="2" y="5.5" width="13.5" height="13" rx="2.5"/><path d="M15.5 10 22 6.5v11L15.5 14"/>',
 cloud:'<path d="M6 17.6a5 5 0 0 1-.3-9.9 6.5 6.5 0 0 1 12.5.8 4.6 4.6 0 0 1 0 9.1M12 21V10.5m-4 4 4-4 4 4"/>',
 upload:'<path d="M12 15V3M7 8l5-5 5 5M3 14v4q0 3 3 3h12q3 0 3-3v-4"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 orbit:'<path d="M19 8c2 1 3 2 3 3.5 0 3-4.5 5.5-10 5.5S2 14.5 2 11.5C2 9 6.5 6 12 6h2M11 3l3.5 3L11 9M10 14l-3 2.5 2 4"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 left:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 play:'<path d="m6 4 13 8-13 8Z" fill="currentColor"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 reset:'<path d="M3 11a9 9 0 1 1 2.6 7.3M3 5v6h6"/>',
 rotate:'<path d="M21 11a9 9 0 1 0-2.6 7.3M21 5v6h-6"/>',
 close:'<path d="m6 6 12 12m0-12L6 18"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 box:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5"/>'
}
export const icon=(name,size=19)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
const cubeGrid='<path d="m27 8 18 10v20L27 48 9 38V18Z" fill="white"/><path d="m27 8 18 10-18 10L9 18Z" fill="#dbe7ff"/><path d="m15 15 18 10v19M21 11l18 10v20m0-26L21 25v19m12-33L15 21v20M9 25l18 10 18-10M9 31l18 10 18-10M27 28v20"/>'
const art=[
 '<rect x="4" y="11" width="46" height="33" rx="6" fill="#fff"/><path d="M10 22v-5h6m28 5v-5h-6M10 33v5h6m28-5v5h-6" stroke="#215cf6"/><circle cx="27" cy="27.5" r="7.5" fill="#dbe7ff" stroke="#215cf6"/><circle cx="27" cy="27.5" r="3" fill="#215cf6" stroke="none"/>',
 '<g transform="translate(0 -1)">'+cubeGrid+'</g><circle cx="43" cy="38" r="10.5" fill="#215cf6" stroke="white" stroke-width="2"/><path d="m38.5 38 3 3 6-6" stroke="white" stroke-width="2.4"/>',
 '<g transform="translate(0 6) scale(1 .87)">'+cubeGrid+'</g><path d="M9 12Q24 -3 45 10m-1-7 2 8-9 1" stroke="#215cf6" stroke-width="2.5"/>'
]
export const illustration=i=>`<svg aria-hidden="true" width="54" height="54" viewBox="0 0 54 54" stroke="#172137" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none">${art[i]}</svg>`
