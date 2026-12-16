// Fotos reales de producto procedentes de Open Icecat (cuenta PiezaClavePc),
// cruzadas por EAN/GTIN verificado de cada ficha. Solo marcas patrocinadoras
// de Open Icecat tienen datos; el resto de fichas no lleva foto.
//
// Procedencia y licencia: contenido abierto de Icecat (Open Content License,
// https://iceclog.com/open-content-license/). Las imágenes se enlazan desde
// el CDN de Icecat (images.icecat.biz), modelo Icecat Live; no se descargan
// ni se republican los binarios. Aviso requerido por la licencia, también en
// el pie de la web: «Database Right data-sheet 2026 Icecat. All rights
// reserved.»
//
// NO editar a mano: regenerar con scripts/update-icecat-images.mjs
// (--dry-run para previsualizar, --check para comprobar disponibilidad).
//
// Formato compacto: id de ficha -> [ean, src, thumb, medium?], donde
// src/thumb/medium son los sufijos (hash SHA-1 en base64url) de las URLs:
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, tarjetas; puede faltar en datos anteriores a su uso)
// El EAN es el usado para obtener la foto; un test lo contrasta con el EAN
// actual de la ficha para detectar fotos desactualizadas si un lote lo cambia.
// Generado el 2026-12-14.
// Bloque de fotos: ram.

const rows={
  "adata-xpg-gammix-d20-32-3200":["4711085931726","UzdJ2R3LDN8KUhJDKVbznXENea8","uupMyLfOlORIl_TFaldzc_9EDvc","2Dq8yJCj55wOVpXM2f-jAoIDBD0"],
  "adata-xpg-gammix-d30-16-3000":["4711085931825","wpx3rSjHzWCCEZ-zfBW5iEhe89E","DcAizhgl3cYhXx8EflT97NtapTw","NI2eD122Nhs9Pih4SIWoAJ_wtm4"],
  "adata-xpg-gammix-d45-16-3200":["4711085934826","zKZDOO5MUUk7tlreleOeahPXtW0","oegwn2c2dD3BFOHRIMXx9Cjr708","AmS9beGi5YjnqBvTUgJ5kk1m3l0"],
  "adata-xpg-gammix-d45-32-3200":["4711085934833","zKZDOO5MUUk7tlreleOeahPXtW0","oegwn2c2dD3BFOHRIMXx9Cjr708","AmS9beGi5YjnqBvTUgJ5kk1m3l0"],
  "adata-xpg-lancer-32-6000-cl30":["4711085940544","E9BZnByrBzl3LuB6jQ_5CoFruG4","-JqgwUtCEiPqsQtVl9Dn4UZJHVY","Nz4mYsvCg28N_0iF9DoOsayutvg"],
  "adata-xpg-lancer-blade-32-6000-cl30":["4711085944382","chrUdRWwTper8J0JctR6R34jUIs","eCqUlNsSMRO7iiWajLXlpf6ZGMo","PTCG2chkB9PmBNNl61K-Sq4XzVA"],
  "adata-xpg-lancer-blade-32-6000-cl48":["4711085948366","84WFsY0BRc9AaQR91HrI0LW36A0","vS4H_tO5IUcKSVK56y9wA1Gf8dA","C7fMIpDI1PSDrS0BhcbCtGVX324"],
  "adata-xpg-lancer-blade-32-6400-cl32":["4711085944610","lIc2gfzX01wXnDYL1TvdEWaQ9tc","2awINMIdwWe_kXChGXkfErr9LLE","_11OdtwLPh9-nj0mQ29Nu4Ft5cA"],
  "adata-xpg-lancer-blade-64-6000-cl30":["4711085944573","lIc2gfzX01wXnDYL1TvdEWaQ9tc","2awINMIdwWe_kXChGXkfErr9LLE","_11OdtwLPh9-nj0mQ29Nu4Ft5cA"],
  "adata-xpg-lancer-blade-black-32-5600-cl46":["4711085945457","84WFsY0BRc9AaQR91HrI0LW36A0","vS4H_tO5IUcKSVK56y9wA1Gf8dA","C7fMIpDI1PSDrS0BhcbCtGVX324"],
  "adata-xpg-lancer-blade-rgb-32-6000":["4711085944887","pEgTahFlRFSrZInrpLakEih96ec","cZi65fAKYQDATecg3LZZIYbNY_E","W3VwrieJFGPIRJB9j4PiZjoDWkg"],
  "adata-xpg-lancer-blade-rgb-32-6400-cl32":["4711085944962","84WFsY0BRc9AaQR91HrI0LW36A0","vS4H_tO5IUcKSVK56y9wA1Gf8dA","C7fMIpDI1PSDrS0BhcbCtGVX324"],
  "adata-xpg-lancer-blade-rgb-64-6000":["4711085944924","z4lr6OXPAu9rCLQD4qdNZU_tJHE","QM8q2OEfCLGGL_5DBqudivMVM14","EjpuOro-GoN7HCglkHBNUQBG8hc"],
  "adata-xpg-lancer-blade-rgb-64-6000-white":["4711085944948","2MTE4ZWCpE_A-cu9DNkeY9h5qXA","el_wRbfAKaBcUMyxM59B8Ufgz6E","vgCdMSq-O7LTHTAnAGu7i2wQum4"],
  "adata-xpg-lancer-blade-white-32-5600-cl46":["4711085945433","qyMb1IRL5Iu6JynNSiPlZG5pLSU","9pQG6uhxPsHhjfahHcPNRJckBi0","hZVUyBEL4eLbPHcbl65Ku4L9TZk"],
  "adata-xpg-lancer-blade-white-32-6000-cl48":["4711085948342","kQAmSVSQUyiIXq_1NKtBCDVJWCA","fBM4OBblyGu8CrZwZ5NRTI83c-Q","stlHqyES-zBRbSgqhacXUOUu7BM"],
  "adata-xpg-lancer-neon-rgb-16-6000-cl30":["4711085948960","GIr-kIMlXmS9wTTEvvIPG5gG6qM","gR03Tyo9o2zJ1_tInPG6WQWI2M4","Ya5PD0sym9eE9yMej28fLYjZLaA"],
  "adata-xpg-lancer-neon-rgb-16-6400-cl32":["4711085948984","GIr-kIMlXmS9wTTEvvIPG5gG6qM","gR03Tyo9o2zJ1_tInPG6WQWI2M4","Ya5PD0sym9eE9yMej28fLYjZLaA"],
  "adata-xpg-lancer-neon-rgb-32-6000-cl30":["4711085948977","CbWZRc9JTp1yssfbrzEUPfUILTY","NJbBkzSrLUx4-xL2dtUilIUge6M","eHtnBN1mhyftQftckVD445u_gEk"],
  "adata-xpg-lancer-neon-rgb-32-6400-cl32":["4711085948991","KoRzOwp6g9p4W7MhSHb63vM0c2k","up6lx76SnJkCYchGJkI2K7gIRQY","Gt3plvWne-BHw6NquQkcgYG-w-E"],
  "adata-xpg-lancer-neon-rgb-48-7200-cl34":["4711085949035","KoRzOwp6g9p4W7MhSHb63vM0c2k","up6lx76SnJkCYchGJkI2K7gIRQY","Gt3plvWne-BHw6NquQkcgYG-w-E"],
  "adata-xpg-lancer-neon-rgb-48-8000-cl40":["4711085949059","KoRzOwp6g9p4W7MhSHb63vM0c2k","up6lx76SnJkCYchGJkI2K7gIRQY","Gt3plvWne-BHw6NquQkcgYG-w-E"],
  "adata-xpg-lancer-rgb-32-6000":["4711085940834","6cvmr-PD8wozxuG4DV-d92afwUs","HrtyjQ67Pid8zKeKMypLTNNLrYU","HOEPL7XQPVSz2QODxGjRlaQ2adU"],
  "adata-xpg-lancer-rgb-32-6000-cl30":["4711085940827","6cvmr-PD8wozxuG4DV-d92afwUs","HrtyjQ67Pid8zKeKMypLTNNLrYU","HOEPL7XQPVSz2QODxGjRlaQ2adU"],
  "adata-xpg-lancer-rgb-64-6400-cl32":["4711085942685","6cvmr-PD8wozxuG4DV-d92afwUs","HrtyjQ67Pid8zKeKMypLTNNLrYU","HOEPL7XQPVSz2QODxGjRlaQ2adU"],
  "adata-xpg-lancer-white-32-6000-cl30":["4711085940568","vig2TLQmFlt4Xa3QC-RqmD08Id8","78XmFJXKaNLPOiWZAyy7DqLSNvU","tJ2wmwr5zMILe2jWW7L7eg8GRuI"],
  "adata-xpg-spectrix-d35g-16-3200":["4711085943316","QWAx4EAxAD9OG811GBtHrxm5GKU","rFnHHKeGcNmhAhGkZf89E4S90Wg","OnzUOfEnxqZ7jID2FmX9LyZ3s8I"],
  "adata-xpg-spectrix-d45g-16-3200":["4711085939708","zKZDOO5MUUk7tlreleOeahPXtW0","oegwn2c2dD3BFOHRIMXx9Cjr708","AmS9beGi5YjnqBvTUgJ5kk1m3l0"],
  "adata-xpg-spectrix-d50-16-3200":["4711085931283","8Qizku7YAw_--uSnatqfx4o7y0w","FA_2U8UCTiCNnAx-aAo7q1PBrT8","ajBYksFaqJSiJy-Qk_t29NaIFKM"],
  "adata-xpg-spectrix-d50-32-3600":["4711085934468","8Qizku7YAw_--uSnatqfx4o7y0w","FA_2U8UCTiCNnAx-aAo7q1PBrT8","ajBYksFaqJSiJy-Qk_t29NaIFKM"],
  "adata-xpg-spectrix-d60g-16-3200":["4710273774824","q6hjXNSBLOcOmI7XjaiKfrG42N4","ihK0R1It5AcE_cUXMMWDV-mSC8k","N7RgMLjvnzRjP1wMDlGoZ09AjPw"],
  "adata-xpg-spectrix-d60g-32-3200":["4710273775111","suSCtOKuWM2lwtXwE2TACjM8xcE","aoQdGb7Bn3owrdZEeQq270JZLaY","mmqGrst28rRsCNiZjBZDlwQulOE"],
  "gigabyte-aorus-rgb-32-6000-cl40":["4719331831745","k_KhVf561HQw-GHjpyWu00jk-Uw","ZeIhLy_1hxA1SWis9-JWX15yLcs","Hz75B-8OR5JM6m3uKNwy8H338-g"],
  "kingston-fury-128-3200":["0740617319811","vHWQsjWV-JMtLdnbMWRedKaKa7s","C5cnHWXWAeVVNEGgRaFxcdHGRWE","-5Xem8fCi3IJ_KQS00Lg9cqJ0tA"],
  "kingston-fury-128-5600":["0740617335194","IdPfLIm1I1Y0VHncyb46M1B4K8g","qe1oQmZ5ds4M84vas_6lo-CZOR4","APeQtH3a2Yl7SEi-pxSKcamp8cA"],
  "kingston-fury-16-2666":["0740617320176","IwF7SoELcy5ks0Fj5TuuelUf0gg","SPzO23sXcZVXFAtSA4qGNmiuscw","VL4WeaBC3DGNxr5Lhv9c0ZtUtbw"],
  "kingston-fury-16-2666-single":["0740617320121","t3lAYrOaTiiP-quBuFDBcssqlkc","3kyAdEJPKnUBQrsH0WudOUn23oc","iniuKHdPC4cW9HgA4hGo0IvWFGQ"],
  "kingston-fury-16-3000-cl15":["0740617320046","g2Avg2saYrIR3shvpJM33QmEiUE","0-UVgs2kwUbVPf9RBRM-LexNKTE","rqCeawRzN0parLqxtuLc_oWkqBQ"],
  "kingston-fury-16-3200":["0740617319903","2kYFLbPUEAbhOdhLyUQRJTA1w8s","bLKH4UVn0EZSWRx1zgfzPfek4IQ","NgY1pAP_nkLTUl6k3e0ouwOWsoc"],
  "kingston-fury-16-3200-single":["0740617319859","fRKQa2JbIo8C-UNa_CJToYykQoc","GWV7atAy_eDdUtvl4cE_EpjY0xg","dRvDIa6H04Sa0nPANsbwW3S2Un0"],
  "kingston-fury-16-3600-cl17":["0740617319781","Tu9y6RLbiOiqIu45T2idPkeCSts","FpD7Kd3rbjE5fuG1zY25w26rXlI","MEByAkWTJkpvPwJy7Qv0BmOlwDs"],
  "kingston-fury-16-5600-cl36":["0740617331769","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-16-6000-cl36":["0740617331721","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-32-2666":["0740617320114","IwF7SoELcy5ks0Fj5TuuelUf0gg","SPzO23sXcZVXFAtSA4qGNmiuscw","VL4WeaBC3DGNxr5Lhv9c0ZtUtbw"],
  "kingston-fury-32-3200":["0740617319842","2kYFLbPUEAbhOdhLyUQRJTA1w8s","bLKH4UVn0EZSWRx1zgfzPfek4IQ","NgY1pAP_nkLTUl6k3e0ouwOWsoc"],
  "kingston-fury-32-3200-single":["0740617319828","mngNh1-wyUiPc714stOY3lzhtXA","7FnzRrl2m4D7QJSwZWGlXak16p0","R4z4zLGVfGHIEOAMNWQL6AX1ncM"],
  "kingston-fury-32-3600":["0740617319743","IsV-zFDA6GDAbEe8vaUSjg7FM_4","_EQENZv7etPqXqb-ck0dCFAF-dk","UcIT33HBMVz6SgJnmlvVlIMhQaY"],
  "kingston-fury-32-4800-cl38":["0740617324365","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-32-5200-cl36":["0740617330878","OtpmGsxhhx1NKM0PNqgwUIRBh0U","POPgAbAPdyncqaHdPc5w01xdVNk","NZPhf8T-o6Agx8h5ueXgs-E6Yg4"],
  "kingston-fury-32-5600":["0740617325706","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-32-5600-cl36":["0740617330793","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-32-6000":["0740617330755","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-32-6000-cl30":["0740617342994","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-32-6400-cl32":["0740617342765","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-64-3200":["0740617319804","2kYFLbPUEAbhOdhLyUQRJTA1w8s","bLKH4UVn0EZSWRx1zgfzPfek4IQ","NgY1pAP_nkLTUl6k3e0ouwOWsoc"],
  "kingston-fury-64-3600":["0740617319729","IsV-zFDA6GDAbEe8vaUSjg7FM_4","_EQENZv7etPqXqb-ck0dCFAF-dk","UcIT33HBMVz6SgJnmlvVlIMhQaY"],
  "kingston-fury-64-5600":["0740617326574","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-64-6000":["0740617331707","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-64-6000-cl30":["0740617343403","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-64-6400-cl32":["0740617342796","MuP9E5nH9mCMWeHXYwfC_Gi270E","MPzWX3FPbTBVIMflLgHHNoup19w","C3nR6jhiwMjaQvVK0txrkGRyjeE"],
  "kingston-fury-8-2666":["0740617320183","t3lAYrOaTiiP-quBuFDBcssqlkc","3kyAdEJPKnUBQrsH0WudOUn23oc","iniuKHdPC4cW9HgA4hGo0IvWFGQ"],
  "kingston-fury-8-3200":["0740617319910","fRKQa2JbIo8C-UNa_CJToYykQoc","GWV7atAy_eDdUtvl4cE_EpjY0xg","dRvDIa6H04Sa0nPANsbwW3S2Un0"],
  "kingston-fury-8-3600":["0740617319798","kJB8GyIBzBf8qj3_pMKnM0Z7CXQ","EYR8GBYWgwXFWi6Dt0v_E9-YLTc","c58QdezU7vJ8F-MjmcEoWUchBkw"],
  "kingston-fury-beast-rgb-32-6400-cl32":["0740617343168","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"],
  "kingston-fury-beast-rgb-64-6000-cl30":["0740617342758","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"],
  "kingston-fury-beast-rgb-64-6000-cl36":["0740617331882","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"],
  "kingston-fury-beast-rgb-white-32-6000-cl30":["0740617343311","8jy50yWJ8Q58ylfz-QEAFnysN4o","OeMo0z_K6olvguDhgczGcluJKHg","a-UdfQCvtCr-TtT5-1FCP6v3_Hc"],
  "kingston-fury-beast-rgb-white-32-6000-cl36":["0740617345889","8jy50yWJ8Q58ylfz-QEAFnysN4o","OeMo0z_K6olvguDhgczGcluJKHg","a-UdfQCvtCr-TtT5-1FCP6v3_Hc"],
  "kingston-fury-renegade-128-3200":["0740617337884","0yUHJq0bV9QSQ6qe2Dwjx1vtskE","M-KbtDgHwHHfFZsMpHpF9hbisFM","k1ckL8b8I0HVrAe3Z54xaKkVAWg"],
  "kingston-fury-renegade-16-3600":["0740617337815","wBKLA9BqAmZ7_viUH85Qc0fTzgs","DCP6VkH0q4A1s2Ymk6gROkY2Yp8","cdbq70nFV4Vxhe2cmG7lmtmaUCs"],
  "kingston-fury-renegade-16-4000":["0740617337730","wBKLA9BqAmZ7_viUH85Qc0fTzgs","DCP6VkH0q4A1s2Ymk6gROkY2Yp8","cdbq70nFV4Vxhe2cmG7lmtmaUCs"],
  "kingston-fury-renegade-32-3200":["0740617337914","wBKLA9BqAmZ7_viUH85Qc0fTzgs","DCP6VkH0q4A1s2Ymk6gROkY2Yp8","cdbq70nFV4Vxhe2cmG7lmtmaUCs"],
  "kingston-fury-renegade-32-3600":["0740617337839","wBKLA9BqAmZ7_viUH85Qc0fTzgs","DCP6VkH0q4A1s2Ymk6gROkY2Yp8","cdbq70nFV4Vxhe2cmG7lmtmaUCs"],
  "kingston-fury-renegade-32-4000":["0740617337747","wBKLA9BqAmZ7_viUH85Qc0fTzgs","DCP6VkH0q4A1s2Ymk6gROkY2Yp8","cdbq70nFV4Vxhe2cmG7lmtmaUCs"],
  "kingston-fury-renegade-32-6400-cl32":["0740617329780","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-32-6800-cl36":["740617331493","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-32-7200-cl38":["0740617331455","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-32-7600-cl38":["0740617339482","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-64-3200":["0740617337907","0yUHJq0bV9QSQ6qe2Dwjx1vtskE","M-KbtDgHwHHfFZsMpHpF9hbisFM","k1ckL8b8I0HVrAe3Z54xaKkVAWg"],
  "kingston-fury-renegade-64-3200-2x32":["0740617322002","591c4lZbEnao-lGXPJ2p2ZSWzk0","kErgt26XfhwJG_09vAnriuzWPWM","erJhRP0_weJe1N6H7X21ZrxrO4k"],
  "kingston-fury-renegade-64-3600":["0740617337822","0yUHJq0bV9QSQ6qe2Dwjx1vtskE","M-KbtDgHwHHfFZsMpHpF9hbisFM","k1ckL8b8I0HVrAe3Z54xaKkVAWg"],
  "kingston-fury-renegade-64-6400-cl32":["0740617339529","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-96-6000-cl32":["0740617338805","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-96-6400-cl32":["740617338676","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-cudimm-24-8400-cl40":["0740617346855","t1eQtaJ56OnG56KTtPcHUmyh3ak","X0sECukb9tAA13-_YI8vQ5JvIXs","5JSh1Hm3R4z54klXvr3-66lHPyI"],
  "kingston-fury-renegade-cudimm-24-8800-cl42":["0740617350449","a0KZxz8e9ak9B13ITkiVSCz78FE","zluKnf57U9pqr4bQLxvvuj8nc1M","95t36oy5XWeHjMPyJXucG0w8dDQ"],
  "kingston-fury-renegade-cudimm-48-8400-cl40":["0740617346824","SgkeubAJwU5K7W3ZZ-5A4_-Qcz8","z4VGsjAXbfkmN9dDTK00NrPb1wA","VeRynHTq1ktY1tRLqnEGgLzINoc"],
  "kingston-fury-renegade-cudimm-48-8800-cl42":["0740617350432","re5Qf_wh-9GF59p1i05iCWuxnqw","A9ohefidye41lY-3mXCFMqWGAIU","FxVEo4QCMTLLzXpq8UiIyEwUALw"],
  "kingston-fury-renegade-cudimm-white-24-8400-cl40":["0740617346848","XtE8hCEViFIGf_fghDDec7aZX2w","ZqwfzI1Vp2Y-XQypas5j8cRT7-M","ibmqurxOt2l8sQhmZYI45NalJ9c"],
  "kingston-fury-renegade-cudimm-white-24-8800-cl42":["0740617350425","uFhiyUl7pgvSXPiP16S6kTnMHxc","wwe10czYzHnTeAjtf-YPL0kaBjU","KILJrKgBZVuiNNd9r-9xovY-EB0"],
  "kingston-fury-renegade-cudimm-white-48-8400-cl40":["0740617346831","xB6BYnFTRo-T1rt69pUVQgl8Oro","wXKaIuQXDvb5CdsBTaTWN83SiEo","0g2UQKCO8erMg0_Y5kur3tdveL4"],
  "kingston-fury-renegade-cudimm-white-48-8800-cl42":["0740617350418","BRVbUF-PojZfWeiHFX7b5cS9fl0","uN84QEaN7yrrqCrSDMOvJC9P8fU","kVxjE-x5QMLNQ1pRJz-Y9FFTG0g"],
  "kingston-fury-renegade-rgb-32-3200":["0740617321777","W--qYcPqsrJync7qgW66OXK1msI","xCDOnPlSX6WgCtcEBLYF2qzMyfE","SDKLlziLSp6d3801KEnoObTDgmg"],
  "kingston-fury-renegade-rgb-32-3600":["0740617338225","0BCBGjTzTODr5d4wBSfnQ4KmpnU","g8y6NWXb7pkx-hwtlnBcDcupcjY","lHeNTaZo2KvLgFJRyXNWP1__T_o"],
  "kingston-fury-renegade-rgb-32-6400-cl32":["0740617329742","phdRUq_oPQddQCMFvOBr8ZX54yY","Mm2qNutrxRf145xEP0tU7rfU4yE","K6Th8OxvWQn2s96r1w3_R6V115k"],
  "kingston-fury-renegade-rgb-32-7200-cl38":["0740617331431","phdRUq_oPQddQCMFvOBr8ZX54yY","Mm2qNutrxRf145xEP0tU7rfU4yE","K6Th8OxvWQn2s96r1w3_R6V115k"],
  "kingston-fury-renegade-rgb-32-7600-cl38":["0740617339369","phdRUq_oPQddQCMFvOBr8ZX54yY","Mm2qNutrxRf145xEP0tU7rfU4yE","K6Th8OxvWQn2s96r1w3_R6V115k"],
  "kingston-fury-renegade-rgb-32-8000-cl38":["740617339321","phdRUq_oPQddQCMFvOBr8ZX54yY","Mm2qNutrxRf145xEP0tU7rfU4yE","K6Th8OxvWQn2s96r1w3_R6V115k"],
  "kingston-fury-renegade-rgb-64-3200":["0740617338188","2WumEKa65Cc_TanXSBaKQDWDhLc","pwzGN_f3dJQatiUj6rdMxxU_Qds","fqEMkS-gZum712w_ljXRkAhWOPQ"],
  "kingston-fury-renegade-rgb-64-3600":["0740617322699","W--qYcPqsrJync7qgW66OXK1msI","xCDOnPlSX6WgCtcEBLYF2qzMyfE","SDKLlziLSp6d3801KEnoObTDgmg"],
  "kingston-fury-renegade-rgb-64-6400-cl32":["0740617339406","phdRUq_oPQddQCMFvOBr8ZX54yY","Mm2qNutrxRf145xEP0tU7rfU4yE","K6Th8OxvWQn2s96r1w3_R6V115k"],
  "kingston-fury-renegade-rgb-96-6000-cl32":["0740617338737","phdRUq_oPQddQCMFvOBr8ZX54yY","Mm2qNutrxRf145xEP0tU7rfU4yE","K6Th8OxvWQn2s96r1w3_R6V115k"],
  "kingston-fury-renegade-rgb-cudimm-24-8400-cl40":["0740617346893","N2UBNiqlzWfczkUU7KMzeoKWomM","204583GyEaIhUkwSG_dUDUBKmHA","1OMW9yWgymecbei6raF0e4ziYGo"],
  "kingston-fury-renegade-rgb-cudimm-24-8800-cl42":["0740617350524","FjIlvj-iDtriXM86scHF1XHGE6I","HlrrQBjdJrOemRWkVwcVuyZh7eE","I49v5nVByQSygQBCVz7W9gYy3ZY"],
  "kingston-fury-renegade-rgb-cudimm-48-8400-cl40":["0740617346886","29NpyTfw2QuUMyNeGO2sspRDQBs","Ynp_jhY3q-cGYg02WhNrwhvzPn0","3K97e7pX1EEFeHZdeifclpi2t5I"],
  "kingston-fury-renegade-rgb-cudimm-48-8800-cl42":["0740617350517","o_2PHfHF9LtzZYqCejBkvbEsKOk","1m9Lp4uTMmraxpXrrQFY1LHmtO0","h_rq8CDWlilnf_JLIoTUPgfS_lI"],
  "kingston-fury-renegade-rgb-cudimm-white-24-8400-cl40":["0740617346862","IA8-TGqdDMAzPLT4ZA0Qkdx4ZvY","b6Sd_4P9KWLDZlJZAnZKcbB7QlM","PKI_icQYdK3xQOF1-I-3SznQXDI"],
  "kingston-fury-renegade-rgb-cudimm-white-24-8800-cl42":["0740617350500","mf3471WcEnbLTUPChHMvuvHtcv8","DS80wtxYhy1-yNbzyY26zXI1Kzs","q-zXuPTaesOVYueV84rs5_nKQLc"],
  "kingston-fury-renegade-rgb-cudimm-white-48-8400-cl40":["0740617346879","mUOr36QQ833sRZVxoKWDZ4mPb5A","nY3Cf8j6rUw-oSt-oY5TRxrb1UY","Pn0xaqWHFG1GeXftG3uW-ppu2vw"],
  "kingston-fury-renegade-rgb-cudimm-white-48-8800-cl42":["0740617350494","mf3471WcEnbLTUPChHMvuvHtcv8","DS80wtxYhy1-yNbzyY26zXI1Kzs","q-zXuPTaesOVYueV84rs5_nKQLc"],
  "kingston-fury-renegade-rgb-le-48-8000-cl36":["0740617343892","CY8Rn9zZwgCCuUnwnRdL2ZTcE_U","Vi43D-KDwtTtjbcdh6d2aITXjr4","TbL2DHDcu-tLtvEBHolSJ-tpx2c"],
  "kingston-fury-rgb-16-3200":["740617319422","FBeTR_HyGrfHaxc4hUBHa0mKBcg","SiyQ4ZReKUzp9gKmq7zRCJAYVrw","xDWKWjgQ8WKKCL0fvEFgQAY4ZqQ"],
  "kingston-fury-rgb-16-3600-cl17":["0740617337440","irYnKaPNqPxwE_-7Bp9hRyQoj-4","Qhe5aMAK-iHZjEPSWg-YarhiDzM","rRi4Y4w2gil3k1Vc_8zgjQ3ONkE"],
  "kingston-fury-rgb-16-6000-cl36":["0740617331905","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"],
  "kingston-fury-rgb-32-3200":["0740617319149","FBeTR_HyGrfHaxc4hUBHa0mKBcg","SiyQ4ZReKUzp9gKmq7zRCJAYVrw","xDWKWjgQ8WKKCL0fvEFgQAY4ZqQ"],
  "kingston-fury-rgb-32-3600":["0740617337419","irYnKaPNqPxwE_-7Bp9hRyQoj-4","Qhe5aMAK-iHZjEPSWg-YarhiDzM","rRi4Y4w2gil3k1Vc_8zgjQ3ONkE"],
  "kingston-fury-rgb-32-6000-cl30":["0740617342895","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"],
  "kingston-fury-rgb-64-3200":["0740617337495","BZgsDie-cCDv_F5mzNuWpACrtE4","lSWhKy2esUHkPi_nvtJ4wF5SpvM"],
  "kingston-fury-rgb-64-6000-cl30":["0740617342819","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"],
  "kingston-fury-rgb-64-6400-cl32":["0740617343083","O6NfXlgpyYOifyjCkhpee6BaaY4","5VPLmYIEGXvA6wVPyjgzpR1OXXU","ocVOhjn8HnDMllzEUJmyO8GbZkM"]
};

const hex=(suffix)=>[...atob(suffix.replaceAll('-','+').replaceAll('_','/'))]
  .map((char)=>char.charCodeAt(0).toString(16).padStart(2,'0')).join('');
export const realImages=Object.freeze(Object.fromEntries(
  Object.entries(rows).map(([id,[ean,src,thumb,medium]])=>[id,Object.freeze({
    ean,source:'icecat',
    src:'https://images.icecat.biz/img/gallery/'+hex(src)+'.jpg',
    thumb:'https://images.icecat.biz/img/gallery_lows/'+hex(thumb)+'.jpg',
    ...(medium?{medium:'https://images.icecat.biz/img/gallery_mediums/'+hex(medium)+'.jpg'}:{})
  })])
));
