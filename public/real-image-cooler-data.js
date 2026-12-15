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
// Bloque de fotos: cooler.

const rows={
  "arctic-freezer34-esports-duo-green":["4895213701891","b5iaX3bjNlDd7JvOCE9xYQjh6hQ","gnxJs_uD-NF-uDoF-ha5DV9rLYE","pqNK5JflCSnxW8fOl2vZhZhWzXc"],
  "arctic-freezer36":["4895213704120","qOCF_grBxA6F0E5zOGVWitDZwfY","lJByxT91NvnyxHlj_LGwbqzDaiM","J5xLqBWw8Tbw9kRyqP1LIIHfYOY"],
  "arctic-freezer36-a-rgb-black":["4895213704151","akEw6OcrMrvjwjgqVG72IKjuRGo","vSsPY7sTCIlEp8b-sycS5Udmu2s","kmk8QpAWyRhX4cbbLQfZ9wotH7U"],
  "arctic-freezer36-a-rgb-white":["4895213704168","jcdiBNi__jXNUfcZCrB78WcIhi8","gpB2nbX44pZBvOlyGwFQjxS8Pzw","4CZszzL0YqLvvBH1LHR77s9yJEY"],
  "arctic-freezer36-black":["4895213704144","IHqMQapmiUOdb-96Cnkx70pXrTU","ombeflcoA_KgqutKfm9mOg8HnvM","_1jBAxGcSyW3XSEr7r6dOrzxIB0"],
  "arctic-freezer36-co":["4895213704137","qOCF_grBxA6F0E5zOGVWitDZwfY","lJByxT91NvnyxHlj_LGwbqzDaiM","J5xLqBWw8Tbw9kRyqP1LIIHfYOY"],
  "arctic-liquid-freezer-iii-240-argb-black":["4895213704502","6tMT1wIzv_6duSZmWwbcVvai2ZI","c3DRhM6MFKiKAhdGoBwnhpTsY9Y","x-pYJdWsFBqmySvZ2-8HjwEWbyo"],
  "arctic-liquid-freezer-iii-240-argb-white":["4895213704540","troK3E4TXt8LLWLWaw_VgsXOFXk","gqhm3AmVY14LrpggnPlQK1x2gp4","Zqzj76BnsJ3uBHW173YYD_h06Mg"],
  "arctic-liquid-freezer-iii-240-black":["4895213704465","TeV06i4bjLA2BaDq2G2OSbvrj1Y","p97XOTACqk3JGujAarpPxY0yMbk","X_ntz6XFK1aY9Wkr-yTISOkSEUI"],
  "arctic-liquid-freezer-iii-280-a-rgb-black":["4895213704519","6tMT1wIzv_6duSZmWwbcVvai2ZI","c3DRhM6MFKiKAhdGoBwnhpTsY9Y","x-pYJdWsFBqmySvZ2-8HjwEWbyo"],
  "arctic-liquid-freezer-iii-280-a-rgb-white":["4895213704557","itT5Q9MYyFqdTGNPdTHBF92xoQE","CkLiPKO-YDdGGwkfixYuYgftbdY","XqcRtCWBGEfRCOC6CT44FtUwmo8"],
  "arctic-liquid-freezer-iii-280-black":["4895213704472","eVH24ARLtgoVg5hIgGeQIWwmoBA","N-4BN5E0dE5p4JSvmcvTS1zOoPs","ijw72BrucLyfr2LxAeAg-kyQjAE"],
  "arctic-liquid-freezer-iii-360-argb-black":["4895213704526","BahTCupx4olhGlqxT53SyXsohOY","a3s5XbprzH-8cL0vIBZT9FQvIkM","I4RfYQWv49e2nh6E0Cu6u3oR4U4"],
  "arctic-liquid-freezer-iii-360-argb-white":["4895213704564","8qNXZp02df7qJrgi75_LsRL5Su0","U8Ohd1oCTJsFUhgdagYP6jygKow","-mZCc0yj8EofbWXh3LZaOQWv38s"],
  "arctic-liquid-freezer-iii-360-black":["4895213704489","O6P0OmYdIb8IVPf5unL-2kJxrhs","Hg3f5N8U_sjNa2-2745vd-3an9o","vidi97q4rRg-fibmsxwWfp5cNlY"],
  "arctic-liquid-freezer-iii-420-a-rgb-white":["4895213704571","wVR3KWptyZJUdH0MgE26ZkGujy4","9xXBhp38B_J7zsuoPwQ5GZX5fH8","htNcc1Hqi6uNbwHl_kBRGRVUnx0"],
  "arctic-liquid-freezer-iii-420-argb-black":["4895213704533","S2ziWRsUMrrmhGYxOwl7L9zk3S8","SfO6gy66102NdRjnASXPpx1UwHU","FBK1VvY80akl67RxLJ3C0gag8iw"],
  "arctic-liquid-freezer-iii-420-black":["4895213704496","EsEBoNZi9Lf0PhqpnQMPapJzmQo","YIdDuCBY4qTLNFEKKqQKZEvKVeE","VO8ckLy0B5hvMRAy5CPKjehQ16o"],
  "arctic-liquid-freezer-iii-pro-240-a-rgb":["4895265000225","9NLr1YmNPpwOCq7TrWgJrS7jWpw","9ttjuJaccKkjfoFtcuoD8No9_nI","b2AesBP31jC5UGuaWQ_EY9e5d5M"],
  "arctic-liquid-freezer-iii-pro-240-argb-white":["4895265000232","QCgQZLIxYMsLNqQciMccMJtUx0U","NFds42_p23a5TCZ2OtW744jf4TE","ETUixmxnzZG5tXEw1KO8wLZa-dQ"],
  "arctic-liquid-freezer-iii-pro-240-black":["4895265000218","-hQ3YNh7uQKWs5saQaMEm-y44Sc","knFquEgz5uW6ccNVbsWe4BGT0N4","fu7z9cIyg08jLgFaWPEsjJhW1_I"],
  "arctic-liquid-freezer-iii-pro-280-a-rgb":["4895265000324","ieEbf8tDYvrppBjoZeA3c9XiqxY","8LohD9DFmCA4FBBE4XvstIGFkAE","XYv4KNanNOha5QYqxjLGbalhhjQ"],
  "arctic-liquid-freezer-iii-pro-280-a-rgb-white":["4895265000331","4fs1O5hTFKnDQiapNMsLJnFcj08","8GfhTId4_jRzKYToYXVOBgYWcU8","A8YRdmQBHI6liI2ul4800e_ER4I"],
  "arctic-liquid-freezer-iii-pro-280-black":["4895265000317","oy_YmN78Zp6Pe9kPJ-XlPOXAumI","nra44Y_tvYcdu-S_7cjoFKZuGHA","bxjc__kjJWhlb1uI11cTr6sDACo"],
  "arctic-liquid-freezer-iii-pro-360-argb-black":["4895265000256","4wSD6y4I394CWiilG4pI0_TBjvQ","iknTMBprdilvOVy3hcaDphyjK4k","a9NBh4U8GH6_Qn_ghD80BhFrNXw"],
  "arctic-liquid-freezer-iii-pro-360-argb-white":["4895265000263","SA0RjDTOnbJshIGdD_GtTzCNmPA","p1ycKslNtTKshwDzkoV6ULqXQl8","rKj6cSlAmO8xhEYDpfRXEdhPoZw"],
  "arctic-liquid-freezer-iii-pro-360-black":["4895265000249","iIpnnL_DNUD1m5coAlOPdtj2fhI","PCx4XW7qBsuWK96xoglnxchdhnc","l7f2FLFoMKT2oAKno48vMxwPp0E"],
  "arctic-liquid-freezer-iii-pro-420-a-rgb-black":["4895265000355","gtXn9ZW9ZH6MI56vz25KvJtdkGs","8rn8bLPLm13gN_T_d6xGvbzJiAc","ISqoBtzDOh3hNvL_vcA1x5WiRFI"],
  "arctic-liquid-freezer-iii-pro-420-a-rgb-white":["4895265000362","5UrE0vwvjYIBSl4huqbhmjA3gSA","r4ykt6TL5WUnzpwHm8efOq2dgeg","bmVoloZ5_RYxae0UwaiZy3i7lpA"],
  "arctic-liquid-freezer-iii-pro-420-black":["4895265000348","jGEVgb5ktdKCeB1UGeCj79QjTl0","aW0JkklzeX5uQUVqHHciQ_fVmsc","VZwBeRcUiLPCySDgv7xrnAetkH4"],
  "asus-prime-lc-240-argb":["4711387624449","mB-FR8j_RtsQ6h39RMlcvsOevpI","4tg6miN438RK8RwI4zQRMyLzHp8","eosDlSeTsQ_Y6-5bo2GjiJu73UA"],
  "asus-prime-lc-360-argb":["4711387624524","lh6HH5svI9zz2yzUUqrCBviRL50","FFeyT6tvy3aaIe4DCZ2D3vXLTvU","75b3kPB1JGXnR9xaVLdxmvId_wQ"],
  "asus-prime-lc-360-argb-lcd":["4711387624630","Qbgf53esNsbubPtlrD6r2kkmKzk","DVjER_HegHoUhkIJ5US9g4ksIIs","OOSWFdVU1YjOia1U5fN_A-wNDxU"],
  "asus-prime-lc-360-argb-white":["4711387861509","SSX2DQ9wHYc5-D7XdqTFSM5d41w","ehBDJiyxnNyNVJ0XNKablIpyun8","2xA3sc9BSIIInRtKD1XVe1k76VA"],
  "asus-prime-lc-ii-360-argb-lcd":["4711636403535","vts0cFmLjoADpLC3Ad3qOW22-IA","M2FXK6qSLREkd-7yoUX-gL52jJ8","frzfr-e9jXOYdy5VJOVJ1mUZwqQ"],
  "asus-prime-lc-ii-360-argb-lcd-white":["4711636403559","Zlx8QUIHPDf0mWXcKD-l-zmgE2A","KOBWZcdtzE6Fpw_NaTcTKWUqUPE","UaBhAc3JXvh67ANsP9kg3DyLcOw"],
  "asus-prime-slc-ii-360-argb-lcd":["4711636382526","Jyf-i8Jad6a9g_KVpOwRFFOQXBU","nQdeHeFxQ3yoba3NWLSKEk867ho","CKMPWoPOXm4CrjA3uXdbs53jDYU"],
  "asus-prime-slc-ii-360-argb-lcd-white":["4711636582407","tTSWJYwTxXcQXWr7Kl9qeBfdydw","hbUT2psgSVEvb5JeYUl503ZNQlI","X8Zp8D0CLte_VeRofxTqeoSMFO4"],
  "asus-rog-ryujin-iii-360-argb":["4711387050514","P54OjbqOilYr4BiIo901TBelh0k","vM7GX5ifcNUSfQqWRC9ckRtwNPs","GZT6e3r_gmkCPsvDUbsd4oKbuh8"],
  "asus-rog-ryujin-iii-360-argb-extreme-black":["4711387715253","svbfChbxKwode1DuNs7eoI9PeF4","nlnYdTKDD9AqVDHSvnPmqFHVTys","RrA7g6rf2cN2eJ3uK8nRtG-UerE"],
  "asus-rog-ryujin-iii-360-argb-extreme-white":["4711387789957","nO9pik_24dUAmux0zIazJk-fynM","nV_1aIfuTvpdrz0mkZ5UatR1_e4","TtHftKbTBQ5MHsjEzUW0WC_gVPc"],
  "asus-rog-ryujin-iii-360-argb-white":["4711387190579","anMm8JCECHApeAST65cSm06_NZQ","tCk4h-7rSbm78cAMDIrvziucPjs","YUgCzEhDtVLke47bBnT1QzmGGaI"],
  "asus-rog-ryuo-iii-360-argb":["4711081927945","L5bQbSzhTr9_shSep2APSJsfyXk","G5T-kWoZvBKwPMuSBvsaDzBeQPQ","spVd6p0vion3jnyqNN2cFnMooZQ"],
  "asus-rog-ryuo-iv-360-argb":["4711636237895","bXXB9FTLe-Ox0gMAtZbEKJSY0nQ","dCg7ZHDILpTPcTgOUobrbzA8nWY","X2Z4wwlPt8P4zeOeMKQQQIcHyMc"],
  "asus-rog-ryuo-iv-360-argb-white":["4711636250481","E3Mhu0x7J4tuPqIcWJR1uyPKa44","_Lw3eJMG4dqjPk20AUxVRQIU808","TJQlO3MOMjAJX3SOkhx05Dp-wdo"],
  "asus-rog-ryuo-iv-slc-360-argb":["4711387850657","qCTmoJllWJTebQ2veRn7W7UIdLw","TLARvNLLTkKZJ1OmSqf0hZ3m0PY","bYFKx5UAowl7UshJb8jUt9S5NlE"],
  "asus-rog-ryuo-iv-slc-360-argb-white":["4711636139694","EAw8aK0sKGvuOlu6Wdz7dRG0Dy4","pLeUHMjFna_WUpgYMim9PuYlAoo","1T-ixBVAakRQ7njfU-h4um5ZfP4"],
  "asus-rog-strix-lc-iii-360-argb":["4711387414590","yfoogaHxrcZz9Fm08YisXpTtyv0","gS1rzLXQy_IOaNi2lPJHuwTlu2M","hzKv_AGQq-he-RPURRbve7j0HsU"],
  "asus-rog-strix-lc-iii-360-argb-lcd":["4711387579671","kkOkR7pGMkcO9zXdiPeW_WUIBaA","bwb-d9x46Rxr28Ihb1pWzlYe1b4","cOe5hfuVuGG4FnWHKx1lakORBzo"],
  "asus-rog-strix-lc-iii-360-argb-lcd-white":["4711387579695","hYYAsR6WkDCLFRyhvf78gw8pb90","ivR6ZAa7N3Zg-Fh2ccTDxfj270c","iPUn8TK1UxxwXa5vw7eX5wHKxs4"],
  "asus-rog-strix-lc-iii-360-argb-white":["4711387453155","6olk6RGCk-_pP8_ihhVnliY2eUE","Ks9wNIjEp5zJvbh7Aj6hElm9J8g","H1VqMvXu6b2ZRW3wTMp5lwbKQR8"],
  "asus-tuf-gaming-lc-ii-240-argb":["4711387299166","j1QFAOeP2C0-ualjXnC4lsSlg3k","f3WCd0C7m_ya0ZpXtlTwWcKTMdk","EWyOUAAtCBChjldBPB7Co794Qg0"],
  "asus-tuf-gaming-lc-ii-360-argb":["4711387267394","TdRDnVtGoZok6kDDF2nh6MiyzmE","XoGmu7KAyya4OMCCFxdbTz8rr3o","8_hWAJCVxxygKH_s4lUNbodPBeU"],
  "asus-tuf-gaming-lc-iii-360-argb":["4711387929070","8wl6IQzMVJinhDkfikzXD2cbbZA","j-WByp9vx-OGRAWxYDrHkChKzUo","Zs8EYuaGIb5s3rbYJftBdPz7Sn8"],
  "asus-tuf-gaming-lc-iii-360-argb-lcd":["4711387929100","XIRTyhCOrj5_IxFv1os-GlwJfHw","9HSCHrA1ZuHldNmy65rtfe15TnE","6Cg-kaP3e5q663VBWOtMmwixUHA"],
  "asus-tuf-gaming-lc-iii-360-argb-lcd-white":["4711387929117","nmYmi0htdqWN3s5-9MSK8PMUixc","kv00I4ROfIM5xjHmRQLuWy_vem0","HRqRSZ6KyE3RQMHC8BvjqaOYWNc"],
  "asus-tuf-gaming-lc-iii-360-argb-white":["4711387929087","tb8ozbTCCSgihoBfmXGet4dik_Y","f1gGzJR6A2zHdk45nC0h8YtRcU4","kfjkQyxvCtFOsjecvt_rJ3Lhvbc"],
  "bequiet-dark-rock-5":["4260052190739","cjQsflvvC5V8x1eGrgIwzMAzDGI","duF2V2fM4De2pyYOHJLIp6qHwps","G6I2V5SkY7dQxEO8vjzWSjGb1qE"],
  "bequiet-dark-rock-6":["4260052193143","p0UsiZPjjLI4Oi0uWMIm_JUNaO0","nBxEOeuTlIFYKY_JKlksxcNpa9I","degD30cBeMDtTrWxAQM3KBA5I4I"],
  "bequiet-dark-rock-elite":["4260052190753","p8mu0Lf1iM7YzfpwBSb9DZnOZzQ","XKFwh58Ub8PGkWYvPVPpmTmtacI","pHkfk_ctvMkl3HHIHDBz9AoXzkY"],
  "bequiet-dark-rock-pro-4":["4260052186268","hz7siZllRfWvom1ramyNY2sCZt8","LkxdBjPdljRVaq6F6H7OzP9Eug0","DdjJdOLVQHnOS6QLgnEkBqD60FM"],
  "bequiet-dark-rock-pro-5":["4260052190746","wNv-8KPGbWqjDXkZlbGRsM6Jt5o","E9MIEGLa-Pi1-oMhUy6ffCPDUgU","rDl-xarPlB7RaXkHALICFbzXVN4"],
  "bequiet-dark-rock-pro-6":["4260052193938","Idi629cDxY0d2KE599YXztcq3BQ","EdzRXfKyBDOw8Iaw_ouCuFpGQxk","TSvf4V2lbwdG6JCI7q8bXlAzluM"],
  "bequiet-dark-rock-slim":["4260052187319","8SR-AC6b-nO0rrxIyzY4gYzV4fY","QpQuKMnEi4LtA5dRKraeM5rEVJA","gbs0n9xcR310Oq59CyN_Au_NAdA"],
  "bequiet-light-loop-240mm-black":["4260052191125","YAQTn3QWqUYOcSUdewloX6GMbOc","6Nb5YTUUmWjKLuzr39G8oUIgfuc","18bh4VYFJuJDQ59HtIDhx2P5l3c"],
  "bequiet-light-loop-240mm-white":["4260052191149","4WWD603nuYNDTlDZyV6CRjwToek","cuw4RqjM7Tia7CVwkRmoEGIK7n0","WU0BP0l5KTO3T8Z4grB5aJMJgjs"],
  "bequiet-light-loop-360mm-black":["4260052191132","TdVESa4bEihtj9cZgPn3xhvXvnQ","A06lWBotFMhlzpfCFwEwEVCKOQo","0WLsHXJtvXMxnCj2oa3BT7hzpBY"],
  "bequiet-light-loop-360mm-white":["4260052191156","mQyAGS8j6ssfkq0eP7s750d-Hw8","T48x8xnMecXeAJFSB508VOyPWIo","u7sTr8iK-LEmQsMnDKbj8zp81g0"],
  "bequiet-light-loop-io-lcd-360-black":["4260052193228","gcTlzfH8zjaCLD7tcbxhaVKIvS0","eWqLe1PUM8FFKP-NT7qL3ybhRnU","zxSycO4qSedOqr0O6Ub0pO8hdCw"],
  "bequiet-pure-loop-2-120":["4260052190678","0cOpdjTStCgojrufUMKM6EjppDw","vj1xgJPy0wsMOuSFmn8IvGXBEsY","OhwFHmrOLIccA9TBEvTijsIoSyw"],
  "bequiet-pure-loop-2-240":["4260052190692","NFvofvdlHoCbxKjYZ61dISwJZPE","-lCuGwsGOx-AgbyBS-vx61IZh9c","oDWTsPoOOmvnBruBbxGlvwEPAC0"],
  "bequiet-pure-loop-2-280":["4260052190708","fpX3n3bgDZ4jcluotM93M-RIwBs","VwVAjnZYvWRPBAFEmJG5Vxl2xhI","UQ2nE3xhdX0he4iWaVn41BGrw3A"],
  "bequiet-pure-loop-2-360":["4260052190715","GyRGOLzUCjqsMwYMFioWoT6CHYw","GXFtI8DwJ5jp7tLwVvUcohJBNvM","iWBwbfTZx_-xLgRI1-fYGe4X5GM"],
  "bequiet-pure-loop-2-fx-360":["4260052189047","UYVJqRUo1aX78xMsbTmgpv7N5cM","cDs9IF1IWEM9JkUhsAgwSq4prCg","Kiso_HKDRiKdXB8Uu5T-8zFMEuQ"],
  "bequiet-pure-loop-3-240":["4260052193167","8pN9ttA3Js6hPgkVzpDrgOVAo90","7l5aVDbTiuZnuf7sHYgNfZKkMUQ","4GR03SsbL2mjuglK3-uXylWMooE"],
  "bequiet-pure-loop-3-280":["4260052193174","4VNrCyMWeH02i0mOiIaS2XBeLys","1NQOweta5vN4EOujyBPjWKH_yNQ","g_2sLiyjUvuNeVLL6coj54nKYDA"],
  "bequiet-pure-loop-3-360":["4260052193181","-J6b6SjhDVFJzdShE0WfrEHF-o8","eJQS0SZ8rXUUVzOvuwbxaVQzVTA","frKgiFSq8LRQFz-IFBYpUmWkVJA"],
  "bequiet-pure-loop-3-lx-240":["4260052193198","cT9O8MlFHvoJIoMOTFi4ENZ3W6M","4Qhg2WqKqz4IJQkfjIRLQdgcGmE","buKf9U8tjgY73IHQasCzP119X3I"],
  "bequiet-pure-loop-3-lx-360":["4260052193204","n_adAG59DQAi2cJiq1In4NM8pho","t37H0VPMvmYxUHQNVwkqpuiLVzo","SdvTpwqp37LcGjrgo9YMyRa126A"],
  "bequiet-pure-rock-3-black":["4260052192481","IRtAy40kWolQ17-i2PpeNDh8vRU","dBa8VRxzW73spFILHsITrnPYP38","KcSg-fHLlWYP4m_6fk8MJxSpwP8"],
  "bequiet-pure-rock-3-lx":["4260052192498","rGWgtfEFlKV4D6N0CDrlUAVd2sY","GyirbD4LxMC3sn21Bo0GFjfvc9U","WIwCOWqFoqJgMtJLCCzjzNitzuw"],
  "bequiet-pure-rock-lp":["4260052189757","PflYgUKc_gVf_9CSRr2WoEHM-6E","Y0YQ5WGo8YcjGt1PhocDjG3x2xA","7aiPeBbPw7wpWtFmx3Ff5WLAETA"],
  "bequiet-pure-rock-pro-3-black":["4260052192511","cug0C2Jxmtj4KfvHp1lXCcWudpM","mYQzSqu59pICzRbAOSk5eAhashs","pJ24bzxJBFdc6K3x_zUDhk_Qrtk"],
  "bequiet-pure-rock-pro-3-lx":["4260052192528","beYb4j9SlpidsyHcK7yuLCGFbAY","QKAtIri70Dq7StiyEw2U-ho0OAY","NEFLizrvqwkyzeO8Xm5ORMk0td8"],
  "bequiet-pure-rock-pro-3-silver":["4260052192504","BxzLRdemfNsaHHytie-03wkZ3P0","1v5A3oPwVIYTr8xj398S-lzeIlY","a_WGB7qKzSv5quo9nvgMlvuaD2E"],
  "bequiet-pure-rock-slim-3":["4260052193150","1WX_odYKIer0ELiIlm8S70HomWo","r2T4nQujEExPoLSxPcLhr3w0lWI","wl4su_Mv3bbr1ABlpG6tbF9-uys"],
  "bequiet-pure-rock-slim2":["4260052188453","2_wpc2fYCS2-tiYV8s9ibHAkYVE","VDXNtaiG0OLNCw0ukh4sqbtmH58","mX2iz6jO-bodW3w-Uhaw6cq_nPI"],
  "bequiet-shadow-rock-3":["4260052187852","BVLV5Wbp9LgHwB8yJhZOZj_Udsk","zToJ7QT1Sq9AbJ6xRUVj0xaq11E","eEmpPDZJCmq0G4GrPS2PhIK7L9M"],
  "bequiet-shadow-rock-slim-2":["4260052188712","SNpFmhPCt52gMoQUhqKkMZtnTYQ","oq5TyCoqnUogXHx_WssYgFrhUSM","VAgvjrw63etEC_gT3GhRH_V7_AM"],
  "bequiet-silent-loop-2-240":["4260052188323","wn3ux-aMCk1Eu3sp8OubCTWtfjs","l6KOzIWnnjd0nNQpOu2cOX6jrJ4","4s35YkNvp5FinCu1YM1SN-YlU_8"],
  "bequiet-silent-loop-2-280":["4260052188330","QSW63ZnfcJPU5TQYjl05LwSbhY0","q7vVoqfV6415I4Y3kRJLu6WfrpQ","ha4hoOuT2f_Q6dALlqz1rPRGDEo"],
  "bequiet-silent-loop-2-360":["4260052188347","6F8XKVYTCA0ExNgYjqNkyK1pdFk","-bGMKWNXkP6cdVC_efG54HRaToM","RytIkXsSbt5jUaV8vTmlFamZUiI"],
  "bequiet-silent-loop-3-240":["4260052192535","Aoo0Wn4OJp4ShFmj3cJ10BzmEbM","rYHgJCAWcHFXE2yulMCRUu9b9nI","UnrDw8Ih2WLaJD0rQQPPo2jOOdg"],
  "bequiet-silent-loop-3-360":["4260052192542","Zf-YWjvM1UJD178UmVn6TdIIOeA","3UxsRPno1Bo8vBc96xTMmOqOafA","rzhITjiiwGeMT3_KhC8iennZoiM"],
  "bequiet-silent-loop-3-420":["4260052192559","3hm1Xpi5vk8ISIvMeB6ZRUpH1lA","utqn5UWurvkVf23PlB1NBnj0ZM4","9EcPBicVJL2FxUYhJHi6AFtDuAk"],
  "gigabyte-aorus-waterforce-ii-240":["4719331553999","untwtOlKR8fBvxafb5dqn5s1W1g","_vFlRZ6HO9I_esZ1AX4gBW07DDM","xxMSGHa9MyfK0dwHF73b1zVzykE"],
  "gigabyte-aorus-waterforce-x-ii-240":["4719331553944","CsdgBoBJrlwheoXdmTFUeNC3KtE","qpesNMIXkO3_kNM-YugS1fhXjig","hWd_lSQBUNQ0iYeu-X0p4GGerm4"],
  "gigabyte-aorus-waterforce-x-ii-360":["4719331553951","tt2mb2Sf0rYIKCDjwUrsrkRFQR4","9NjuS2u-ENe5fJe4pgE7rg0Z_P4","fDp0bfsUPQGuotL57I1tz7qqfeY"],
  "gigabyte-aorus-waterforce-x-ii-360-ice":["4719331553968","RdRHdUr_7T-rKuWkZiUmgN2PXTc","KC51NprBbduI_7up_VSG0wB7D1s","-QQyV6H0MjEx0SenoUrE5x8m5iE"],
  "gigabyte-gaming-240-ice":["4719331555863","lKEx5uAoy4DvoeBOLiKi3bL5yp8","8Gos2QMiVTkEqSKhjV2D-MLMJeg","OwxrT5TuH1P0B0_uKWQr6Z-x5RY"],
  "msi-mag-corefrozr-aa13-black":["4711377345743","vJQTdjwJ6JoK-r0xm82TP44jWPA","FX6b1kfan96MOKiuAdOA86KBPQk","6LC4TDoqbX9S6El60oxeC7xfHQo"],
  "msi-mag-corefrozr-aa13-white":["4711377345750","RMO2tg9LYbbQaWcC-g-1HZPHsQI","6DZZcDqFHvyjporsKNn064ijcRA","mw5qX_Yer_4iLeGhJjqWcckFrp0"],
  "msi-mag-coreliquid-a13-240-black":["4711377273763","CAcvzXgoL1zMb02LpmHjgbMtPtU","eK9JOYKXHx4163sL5Nl1QkS6oNE","UH4RQG6wcZyuvXFP415sPgFmDWE"],
  "msi-mag-coreliquid-a13-240-white":["4711377276672","0Kv064owZJ05KXze88uHeUnFGQU","vIho8MgBv2IyxNcVhHo2PvKJAvU","h1vmNiT7jCMBFOpoIF7CH2lSUJA"],
  "msi-mag-coreliquid-a13-360-black":["4711377273770","8oC5ITV04XosDqs5yEys5I_uGas","E680WCuiDFx3syIZWZVpgArNwEY","_7iioIT1T1j8xwmtGb99zkthBPc"],
  "msi-mag-coreliquid-a13-360-white":["4711377276689","pvYIottxpN2jvBj9Xc8YSOS6EPI","eqNQUVo4NQJgA5k9RMNKBfthJqs","zCX6kDLZayOcCV6B6qJEvbCX3xE"],
  "msi-mag-coreliquid-a15-240-black":["4711377257305","L9uwY1Y2ssqGVWug74hYWALX80c","Tglny9v24K7UlMnlhXQjd-gCJ80","tPEpQyZR5VId7DVQjpHD0d0WHsY"],
  "msi-mag-coreliquid-a15-360-black":["4711377257312","vi_iOdcR_GzGhJyT73G_DL7Se0k","VWPwgDkMgPQBQ_ngR_p-xHAaKh8","WRjYZO8He7XgBeJRtdDmourawmA"],
  "msi-mag-coreliquid-e240-black":["4711377115728","t-tcqz-g1yNzp-8t41UjyUiT9vI","89ZksiHnid7z-J1S-8-KlksJTZQ","JMrdVey6oU5sslRBjQEwWVI6MI0"],
  "msi-mag-coreliquid-e240-white":["4711377124140","osy8oG78eODjNUjEwB4RkPRZTVU","7geB1IBdcq97DiNKfvAbLXyFT4s","AzdYn4f6xywUlwmBQCJrr6qE6BI"],
  "msi-mag-coreliquid-e360-black":["4711377115735","lNn5KY-plybPOnQdfhefHBCp3OI","P6Lsn9StROZ9CGiAvFz9E4alc70","TP3cRWFVhusQmBp8NJDoQKlCKmw"],
  "msi-mag-coreliquid-e360-white":["4711377124157","QcrS1dbz4x_cXRwUagxjariEvvg","E0W4-z4UC8NA3zaOJy5HaGY0AJ0","xRaXgjiU4IHjTJFwChkk6npyM2M"],
  "msi-mag-coreliquid-i240-black":["4711377233187","W_os98opL_NzCE89YjPXQYKTORY","7mUsJ5GIoJw0TA-PSvOQelFTQzg","30U8b9OwZZnbtmc6n4r2V7CQdoE"],
  "msi-mag-coreliquid-i240-white":["4711377233194","wH0719WWLFxT5MTXcFiywNwcSxE","aNln9o6qof_GabG48_TIf0DQVP4","WWxvliXjh3G5x2uosGrs3YtAxW4"],
  "msi-mag-coreliquid-i360-black":["4711377233200","DKEE1JrUs-5VDwB3MpJ358jSQuc","bYpevHnXe3p_UFI-uLBgojNtdGE","d86TS3b0nmF1FSlIeTA22YLpNZY"],
  "msi-mag-coreliquid-i360-white":["4711377233217","xJKbdSBNFFrptqsN4JXCMT-BU28","dY1kBP21zzeOpy86I9tqZHhAQqc","QcFLvvGe2Gu5dpaGthQOf5ewtRw"],
  "msi-mag-coreliquid-m360":["4711377027939","smIO-gHNu4z0p9xoeJKEcDmIKjI","0dFibw8HScbUfEsv7riT71BSkqQ","VIT7MHXGWNvaRXEHeaX3dDJ8DAE"],
  "msi-mag-coreliquid-p360":["4719072851484","hFYypIL7smbh-Pn4w8i5ZhAwWJk","uVaADUxvSQF7DPytnO118wKhs54","O5QT-_Liql9DRKnMIBY8JFn5JJI"],
  "msi-mpg-coreliquid-p13-360-black":["4711377321310","L4GaaVOxHo0OexmOSpQnn083-Zk","0i8g6KHHAw5ScUzO5DZrcMLWGLA","QVLdFaTw9dmh5R8lCKy7Sfce0yo"],
  "msi-mpg-coreliquid-p13-360-white":["4711377321334","NXf2sTRKjE42b0AwhmJ8iF0US8Q","0NL0nT77JY9snQlVh6xWswq6Xdo","OSOKSFO7Gixm3CUZOkS2AH710zQ"]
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
