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
// Bloque de fotos: case.

const rows={
  "asus-a21-black":["0197105365100","u0AMADMrRVAbtzIGIxwQn2RJ6Xc","kSwtmldPXTg1_KBSQWfJhO0zqjM","iPHlDhh1XqDS_y8bkpruxLCvpSw"],
  "asus-a21-plus-black":["4711387406274","2ZoWdDIl-j8i1FdWkJLJyQLQRNI","BYr12cztlnZy-x99ibxL_fW2vFw","UmiJnRYbDoTVyyicFcossHcSirA"],
  "asus-a21-plus-white":["4711387406281","WgAk_jddTUXDoJPDpq9nd0XAOcw","oKanm6mx0yykxgDwSh1g7oDr8a4","FR1Q-LFbvMfCYbyJPYlNLVvSWPs"],
  "asus-a21-white":["0197105365117","EMQJqSK9kN2xAPZr72m_lPYtiTI","NKXEN3mj2L-eZdFLtjEf0CF9jis","A-A3JmB8O5ENzLkE7wcCxEQELM4"],
  "asus-a23-plus-black":["4711387701133","US7_Y7ywwlPVh_WWbs5PzLlyciA","-pcKqTTOCDdQW42g0vU6tCBRKAg","0fosAr66HLssbIqIykC394V-YUA"],
  "asus-a23-plus-white":["4711387701140","EpwqWjIj-D8pbZfN5XkAK3B0IT4","f9Rgencc-gNbYtivdeGWCb0HfOE","73kOJ-Dj9VCNkPwObqX0vNUSmZA"],
  "asus-a31-black":["0197105798373","CIh8j2um6-UNBKcTrfiL1sry83k","aJONeU3gzyJY2yCQCA0i4vZ5Z9g","ZK0I5noQbEz5U2WqN_ysVF-SkjU"],
  "asus-a31-plus-tg-argb-black":["4711387808856","CIh8j2um6-UNBKcTrfiL1sry83k","aJONeU3gzyJY2yCQCA0i4vZ5Z9g","ZK0I5noQbEz5U2WqN_ysVF-SkjU"],
  "asus-a31-plus-tg-argb-white":["4711387808863","-cvy1H3T6UHaYHHeg_OsYQL2yJ8","KCGIl6uMx0n02FeWNDnwDZFaGU0","4x36YEKBqW1PKziKwowmUhos2BY"],
  "asus-a31-white":["0197105798410","-cvy1H3T6UHaYHHeg_OsYQL2yJ8","KCGIl6uMx0n02FeWNDnwDZFaGU0","4x36YEKBqW1PKziKwowmUhos2BY"],
  "asus-a32-plus-black":["4711387849835","gf2A0tQf8yvhNbLStK3bW9FjLzs","fUm6lJwZHxTHk7j7FdnXFwaGIuI","IGP2YFpWpGd8Vc_GEDCP0wgNlxY"],
  "asus-a32-plus-white":["4711387849859","mPx5Ha78J4dQXVEVYVEej0v0FyM","PbB7itby4HMb8ZgilLBG9HQM1ss","-TvlcssM3ry5VSB5GHPdfFuwh_U"],
  "asus-prime-ap201":["4711081771821","yhNIONo_uSyT3FhOcHdQnlPYMbA","3-7QWuihuZGNJpdcwXqKJat24wM","p9TG2-nwkmoCKMegUWcVheieu1g"],
  "asus-prime-ap201-tg-black":["4711081771838","ctLyJrFaybWG7nm6DQ-WEH54Sp0","KPCBg-YRXepzt3jvel0Yl8EYwJQ","wMATnKMRoCuDKn9BqNp08qidRQU"],
  "asus-prime-ap201-tg-white":["4711081771920","TKxthJUUo5rknp9CzunbwcEfAbM","EGxNf4w2dpaEOFmOWE1NxEOO6K0","Z--AEZY7h9GWt0ADV-LSU55Khvo"],
  "asus-prime-ap201-white":["4711081771913","GlLx7Rnf03tMUwh8ZEJQX4RphUw","zvAhfhlSPE4igrcHR9n0fdtNpGQ","Z4a6ursHUFQIEAw2xV5yQz3O-4Q"],
  "asus-prime-ap303-mesh-black":["4711636165051","8fxm7Hdka0_duPq7ER7CGHzRbQ0","0GIU2yheSzg2YNz_vcUA3dAb-n4","rfHdVi5wKF6su-tL4Hbsc0yfJDU"],
  "asus-prime-ap303-mesh-white":["4711636165150","mFvV1w9Cp3k3eHdY2n6oskGZnpI","zqomhQIl7GSsmREXInytuR7kWKA","InTWyjdB0kvlLr61uulQGs2xCYQ"],
  "asus-prime-ap303-tg-black":["4711636165068","AYss0lZN0HmMGeG5Z1TpLo6bD9U","j5P8DwkSan0MwqMi5DUWZSJi0fE","tEqyth0VTfF7uRim57WJdvekxeI"],
  "asus-prime-ap303-tg-white":["4711636165167","JovS8ZblG1ncZYAO9ZJOsfTbfu0","FRFB-S7X9H3PBLqQVGbaSaESnus","Q8wsogJjNhsQRf-7BgAYs4arhWQ"],
  "asus-prime-ap304-argb-black":["4711636559621","EnBm7CBeA30ctbjdTxIDDCSAP_o","xB62NkATfE1zID9hZKDqORP7GRk","CgEsDwXC-a5iabEAh0AxygPlqQc"],
  "asus-prime-ap304-argb-white":["4711636559706","6uUWfEGqu-2x0Z30RDovXmMjgMY","ymPoVMa4S04FkOSyAdruKzgHX4M","-GqeP98YUsm67UYzQ-UbuHKPsN4"],
  "asus-proart-pa401-wood-beige-mesh":["4711387838747","vSH-irzBbciUzkP1FHNzfGbSb8Y","VM5dovxo_EQKRJwkKvQSw2giKQc","gko1Mt_KLsNwdKlNgH5eLLUtD9U"],
  "asus-proart-pa401-wood-metal-black":["4711387654705","8l8Lk-nyJLB2tPv_iZZTm-DbiRk","67AbIKZzADSMwKNm2M9-y4RSXy4","4ROtCy8QJGIB3ro22D6PPdxEQpg"],
  "asus-proart-pa401-wood-tg-black":["4711387654668","2GjWX6QICwWToO4Y_QF3gatTjlQ","fQo4Zy1_8hQiPi5yauOkiQUjzP8","MoHYyw2f9QGDnInrKIUk9uPU6W0"],
  "asus-proart-pa602":["4711387338490","2unrjnc_1l2Yi2Fm3X14WKeX4Hg","Galwqt95z9LnjpOxGfEx2K692Fg","OHN97thlDh_5f8VesEf3zXRrrn8"],
  "asus-rog-strix-helios-ii-black":["4711636061193","Kk0cPNNFdbvi1B16GQ2N2kXPlkU","sXqmMktu09abixmSPZCrT2tjH-s","vzfRovEzF751xoynqQFsXOrM6C0"],
  "asus-rog-strix-helios-ii-white":["4711636061247","QI4df2rtKljqtvU7btWpg1_oG78","laPSu-_dX8QbmTRa96_Qfpvdwfk","Z8tKBqtwik__bqxToG9Fuj7jTtY"],
  "asus-tuf-gaming-gt302-argb-black":["4711387478752","Jb-1U-TuIk7khmz4blt9H7g1620","WhPffKaj6H5nI12zKAud3jh3Xyg","y6uqpSauSFgm2QSPtqYnY-Bs9pc"],
  "asus-tuf-gaming-gt302-argb-white":["4711387478790","9N5tDJ-oPIbtd1Egjh_HSqI9O4k","fPgAmUS8WVEmPlvnOnZtvD_5B18","Wh0cVhjsj6jLkY2o51saO4Xi1Ck"],
  "asus-tuf-gaming-gt501-black":["4718017105002","h5uRrwHTlEKR7DBWV2PZ0ZTe51g","p1vIb1aXQtNihL-29DcJ1c_3Qw4","cMRNc1QZPnr6wt_xCEIkwMZyDto"],
  "asus-tuf-gaming-gt501-white":["4718017607773","SnHIugyGx_nHRLjTtrWLJCCjT8k","_kFjIbPBkhXuimWRxbRwCI0Z8y4","X6r6rZyvT6JeRF_TYnyDFcgTfi8"],
  "asus-tuf-gaming-gt502-black":["4711081888048","bit-ii2Xmgty6hRr3tDW2N3KEXI","z_SUW30v4y8ZwmDD_xL8WMTf9DY","Sy72VRvPEWqtyAP-ia4D1WlBqy8"],
  "asus-tuf-gaming-gt502-horizon-argb-black":["4711387696613","6WXIZOxD_ii1HC9et4xYK2tMZ0g","X6EKLbvwzap6eY3c49Qnua3Y-EA","zfnHccFQn48vP5hBtdmmV9ds1OI"],
  "asus-tuf-gaming-gt502-horizon-argb-white":["4711387696620","yLLT6Uoz2-0itt_YfsGS0MZWhV0","qOaaMeyKjGGIfDCGrbuKB5wX7OQ","7DbsjYPKwLlbklH3KV_lksHJJ6M"],
  "asus-tuf-gaming-gt502-plus-black":["4711081800439","twEtrfYdHxHoYvrJQEZOmbDD8dQ","87-MhHA8TeX4azRx_qiWuYqqDnA","TFgkcT2vEcbaKEQrwxjPv9aXLIE"],
  "asus-tuf-gaming-gt502-plus-white":["4711387204689","JHn-gXPB6rWhBnueop46xFYrgAc","bD3AHDr_D_w99ZnosaVdhZFSTq0","hRvWQpR9mSfg786cVi6tEBLefog"],
  "bequiet-dark-base-701-black":["4260052190654","y6R94BQ_eFMx0ro04jwTbDXNXR4","PU4DESL5uf5a8GhzWLiPzr62XKU","rV-U6RGVSxxDf8ADTCwciQVpKJk"],
  "bequiet-dark-base-701-white":["4260052190661","c1kkaWsIwMcYbnDHVZXVjUOJ6gg","fQOtAlmI5D3G1aKgYMs3XbDbAZ0","a1YnKLuZ-D2pbKE96IFCGk66hTI"],
  "bequiet-dark-base-pro-901-black":["4260052190142","Of-GBZnZ3yQniuDqWmUnRWN1XWo","g39LLZlxuNactV6DVknUU6mmM6o","dGb6LFvVCFuxvT_raVh4ZvsN_D8"],
  "bequiet-light-base-500-black":["4260052193808","XPqWLQwj8tsXGb-UfwR02S3cxFQ","hgeu0Kuni-SMKuddrgQB6wSOKpQ","pGaJDSkF-thrWzIkKz3xhfzepDk"],
  "bequiet-light-base-500-lx-black":["4260052193884","7Cc9aCM3fT9gC1ZL_grsXeDvXDU","uO-0uUuLIJi4W_bta1NyN4QJtno","qi7iUtFkT-MYiU75jqdfBqNvS7Y"],
  "bequiet-light-base-500-lx-white":["4260052193891","CjJG-1_MbfyIdImijxrKgxAeauU","tptcH-xDzC6idmt36KpptbatUhM","D_XxSOW_H-mjaNk8N-fNNcO7S8M"],
  "bequiet-light-base-600-lx-black":["4260052191736","LvqOSfwu6_J4tiAkm09z2xzNIf0","48clJOAv7VsegM34evuyVYGyW5Q","Ad8n_Z-pdURX2XqU0dN2QbeRQYg"],
  "bequiet-light-base-600-lx-white":["4260052191743","5_IWAOyc0IbxHqDrmPWKhaBmyWk","Cg01R9KxV0AwUUGz4dlChzmKsUo","yaQuR_8IyuS_diDj0d96dHg9cYg"],
  "bequiet-light-base-900-fx-black":["4260052191774","XsAZ3ysHBqqugNBGzlnmnjKaMNQ","hx7HzMqb4r7waQCH6K763DwrJlw","vsuOd-MOa2-ghuQirFDqPor440o"],
  "bequiet-light-base-900-fx-white":["4260052191781","0ucm0ZcZpjgZuC107V7qG8y_UdM","7RzzT0Gyvxv9thUiYCHJkxWhjR0","jmB6RL2chpgXRsbcCsgeRVF_F5k"],
  "bequiet-pure-base-500-fx-black":["4260052189054","WKoztiKfTiXmYMYdsMPxKKTUWTw","MV3M-SB3NXAJs4vFWTIk9uu-9zU","Aiw4v9NyqAO2x1U2QAkq1w8N49M"],
  "bequiet-pure-base-500dx-black":["4260052187937","hTf6wu_u_w_7c-l48wyF6zVpIYA","JGZO6WJYwEHNfUgi3945m9HL_98","GhGDlB0Mw7NTbia8672mAVYFiYM"],
  "bequiet-pure-base-500dx-white":["4260052187944","I88243FhLaf5OKnidQ_YU_woXeg","NzFAFckciKRU99y8vDeSh-b_P0U","fjWTmlYCH6tPYmAwZz8biZxKI98"],
  "bequiet-pure-base-501-airflow-black":["4260052191804","3y61X-41nIt4JcKLeVR6Uj9SlCg","qk4CZWtW7EIvZ-ZFG-2eFNDkXUI","YXvi7sXy8VdrVxS3ItkUv_pWl0Y"],
  "bequiet-pure-base-501-airflow-white":["4260052191811","C6WhbGjgAbEDK-PPmtubFRws8iw","Vw2oeLOpwCFW1KUqHiz0-fGBl18","B5XGSZnNz8CiwW_qILyszPMfiiQ"],
  "bequiet-pure-base-501-airflow-window-black":["4260052191828","onJsSTaK6hEE1_gLG_XkVQRThek","bBHoX6pO9SReb_NB-TykxB5lN6E","pEuXCSDo7VF1XmK9rgMSkuSexts"],
  "bequiet-pure-base-501-airflow-window-white":["4260052191835","sPb84gueRWJ0G_Tj0cdWYfj1Cvs","NuC1EgNn6hSGl7tBNVlnXqlCSuY","FuqDbshGXfDHa4KGC5pBfVOHuXM"],
  "bequiet-pure-base-501-black":["4260052191798","Gd5hYqeVSuN4rxcrJbB2OLEXOhU","rx2Zr3K9sUrJcZm7sjknbUBdjkA","5U9-7JKbbwUYArYQbHi7-V4q-MQ"],
  "bequiet-pure-base-501-dx-black":["4260052192832","k0sANvFwV4vlHviFE0HMV01b_zo","CsB-m94wjn0Y-Zit4bS0JdBCPEs","LT6rwTmSv6IgiinYe6hlprkS_6Y"],
  "bequiet-pure-base-501-dx-white":["4260052192849","PDDetOdbTzEqN4PgWOxU7Ui35hQ","aB6jBnvEuVoAw5jv9maug5kNEfo","exSeQCgVUUtoshEYwH2fuOU7Mjc"],
  "bequiet-pure-base-600-black":["4260052185414","vEGaolBZwz67Rn7l0I53QKb0gNw","HWk9FJMNQ94B8EDnr6ramzuK5bY","jAwpG2R0ypQ1AL06Kai1OqmVb5o"],
  "bequiet-shadow-base-800-black":["4260052190609","_b-T3W-qsIWw8fE0YNVPGFQ5i-o","1sDikai7DSOLOqaxYbCBzRo0Sis","dGcKy714oqcAON0l8C0ZXFFgERE"],
  "bequiet-shadow-base-800-dx-black":["4260052190616","ekXRiPlgc9C6-L-WJy1IXGc3XGA","dJzzmNn0VvR_BsaOILWdaTxvN58","2v09EOfPvMD48CWDLug0kdywE5c"],
  "bequiet-shadow-base-800-dx-white":["4260052190623","kBgCcREh-P9ar2wjd2SCmtEnjvY","uGPCQan7-8vWMSzKguwFnmr5ED4","KVCJX-vaTffTAcCFwDg4aRhkfww"],
  "bequiet-shadow-base-800-fx-black":["4260052190630","WtMN8lIwaYWscUdjJd2YFjS4EIM","0CqD4qrABr36Op54oPlrWHOM8PQ","yxk3KHUkyPk3DuP4p5upNNSNCfs"],
  "bequiet-shadow-base-800-fx-white":["4260052190647","9wrINhd4XlFxRLeGSa9dzJVQgVo","8qbKxjVjdd2Vpu0bRZNb8aLrFH8","dd1tNgxgMwB7b9Lsz0js_OP0V8E"],
  "gigabyte-aorus-c300-glass-black":["4719331551223","P_ISzdZ_0UQiuaefDz57sXGcKPA","3xUcQ9VLLAqA9A8tgl6ygJC0w8M","ZWDcDwWWgYBaRmKJkFIeyQYP-fw"],
  "gigabyte-aorus-c400-glass-black":["4719331554934","bYI2jJ6ktFOdouS0trFI_BPvmCU","tt2_oD3wUXUIJdyrj4oytsmL4MQ","kom_NHD9vi42yaBsjTFSZbAVt_U"],
  "gigabyte-aorus-c700-glass-black":["4719331552008","4kpSD0FfZQvh93cvqn0GB631P8A","jvjHDk9ALMX_aDKYZKyKBqoz4-Q","3NZdV5gXD1WwSr1PbX2Em0T4GIc"],
  "gigabyte-c102-glass-black":["4719331554835","q83owd7_7xguerXVEPwSi9J1F64","sM4M8YsT5XV3JAemIXpL3e15pS8","2glez1cvddDS-CfHz8j4DZWmZ9E"],
  "gigabyte-c200-glass-black":["4719331551247","VzKYlL4wCykP-TML_ddaHupmJDY","onWeuOejDv5BzPcUDXH0qkBh0GY","SCmCsaA_butEMx3OBWrvww4g6v0"],
  "gigabyte-c201-panoramic-black":["4719331555832","oITmo-jubS_1z13Dc-VaLvqACpc","juxUVEwlxNZkV5vPXlrmkDqfZZg","GWWtbmnlq4v3SjbZbqsvpSQzoH0"],
  "gigabyte-c201-panoramic-ice-white":["4719331555849","2d_Q-X1UVZk6sDWcL8_WHzOMOd8","VlHZhr31jYaXBNk_AOupkhKynnM","Ova8rayQHAsz9ztQ5WnqoCOy4ig"],
  "gigabyte-c500-panoramic-stealth-black":["4719331555023","UhDy0P4t-BL-n03fB9W4sjsyU6M","1UkgiyFFyygw178tV3UZt0OGb5U","IJddBpmCn89r8H41hAvKsfhwV08"],
  "msi-mag-forge-100r":["4719072676407","4eYCdDWl-_b-mcFapATZEJz_108","gtZSd0zTDDCPPygjUQTsQI0hx9s","LqtYIqGoJMJBZlwR49G5tkaGgk0"],
  "msi-mag-forge-112r":["4719072949679","oq_aI9zysrgXdndz6HOZDp_cjlM","3rhhSGKnlMbSvgTZa3lMOlAZaJU","PWymx7lVldhWC448eOE3oQsubmI"],
  "msi-mag-forge-120a-airflow":["4711377121576","vQXABdOIGR9arUkHFk8rQBYtXj0","z49jVrT4RtW8RoP5KQR9u3cP_cI","eI7rcStYb60GlWnVNtzDQ6t4JG4"],
  "msi-mag-forge-320r-airflow-black":["4711377121552","2GJLFtrrrs3Sbfp1rAHS5CPZnFs","96D8nRS9bQSPZlWwiFLXo4HaqTo","GamYZcn77y-ObrGiqKrrzjsa35M"],
  "msi-mag-forge-320r-airflow-white":["4711377193474","GDyPmecQarxyUKiwv3g_VvQkM2U","P4gy89LYxtSnWx-Dtj8g8FHjGzw","Y4GjPVz6THrEnXaj5hY2RHYd9Zw"],
  "msi-mag-forge-330r-airflow-black":["4711377386197","NMmc55hhBWGp9q_A-spISb8rwkc","6LYI9n2VcwMStM65pNtSZc38WzE","MiH5b0-_rACr680Irbbykvl6_s8"],
  "msi-mag-forge-m100r-white":["4711377231589","10sdxL2LN0IXzIA5etp1W4cbxhU","SDP8yhKVhITRmYZpfhDmdokeV4E","tL73L5gU0sD2n4SSfpzDsLQPKHY"],
  "msi-mag-forge-m110r-airflow-black":["4711377386227","isQSGfs37ALRoUfRicS_X7L0c0k","nWHVJXMoQXNgSogq6CQMXVXf0jw","Hit2STKi2jMKrzapFtVo19I_FhA"],
  "msi-mag-forge-m120r-airflow-black":["4711377386241","gmn5dnj1jyPOmMtNm69h2WPtTgs","FyCpnG1hcBw7xvyDv7-K0zqUcCo","8QgkFb-jtuyzWUnuZF2wCmLgxwA"],
  "msi-mag-pano-100r-pz-black":["4711377231565","0bFCoVmtAnXpJzqtmngZXhqRXyo","_6hSv1qr9yyvHmZ0JZVT9p89CoE","axtP_X3E3T4dizujIojToXlpeTk"],
  "msi-mag-pano-100r-pz-white":["4711377231572","tD2xk74BDzHSo_6KYfsei2a95dQ","ShKRRxx-goAclWytbw-DeKA2hzk","zKq0OmoN5NK2kfHVNrilfA-LmyY"],
  "msi-mag-pano-110r-pz-black":["4711377293181","iJD46AoeuJFJCD96z_PLKWU-8-g","tKFr2KrGeEYPmprYjMMVsN-QBNo","vgQEjx20rtgmb9xAYlcdpdz1AnA"],
  "msi-mag-pano-110r-pz-white":["4711377293198","M2Pg-9pYwc6sL0YZ_KvvcsCjF3Q","r8PNZSn-yQmIGHUCCDSFP8KYWR0","PLHx788PlbvhWZYG8ASLwOYqMdg"],
  "msi-mag-pano-130r-pz-black":["4711377365758","hQiMbJ-56-DBwvJTwpIAH3mtrQE","PXArM1x1ua9O46h8discBn1Gecc","25hGjFPa8blZpyNZVZ3A9O3-ztU"],
  "msi-mag-pano-130r-pz-white":["4711377373302","Rt1RqBfGUzezO4LUNiBcvs8hWWA","i_IeCiUreFs9GTfqmStvCKkC4OQ","gI7FEVfEFXN_R1R2usay4bQ-zaE"],
  "msi-mag-pano-m100r-pz-black":["4711377136471","kZhaRINGK28tIZEgzWq2HPGZsCA","G9KFpZrG6NHKMzuJPcKaiTclwLE","FrIzP3j_ydgZ5BJRa2mPJxKJFmY"],
  "msi-mag-pano-m100r-pz-white":["4711377136488","SdUpUEPw6sM6yPjOp5eRbA3o6cQ","s1CazEXJUYGDBU-NhoLLeifj5Mk","WTsiMxd-7Sv9kEjan6WsiKpa5Kk"],
  "msi-mag-pano-m110r-black":["4711377405003","l6fFrHozR6HfG-c_WYYDQdXRvME","Os4gapTFjs54Rp8rYe_s2ilbM6I","X4WAoPzirnvRtp1NKUQRvymTczg"],
  "msi-mag-vampiric-100r":["4719072720247","9J_HGH6Tc2igEpDlG_cpb-u3cZg","k4m-4YUui-2Q2jJ-EhJwh0qM6HI","wp2Wja3QsHq05M1j7xvzwkIIVLs"],
  "msi-mag-vampiric-300r-midnight-green":["4719072829339","eEaiO7pehZhL9VBrwDtY9d5yAns","khHdVGm2x2BGfH19z291JaHqQAk","9MXinorfRZXHHj-HXj98tWpEwZ4"],
  "msi-mpg-gungnir-110r-black":["4719072715601","jTj2YMASwK7Y4pTm_hJpYhOqKIM","zGmfzV-5-6o60evA2EGaaB96_ag","oiB3XsCdS--k4irTzDlM38LEWN8"],
  "msi-mpg-gungnir-110r-white":["4719072899301","dWDw4Cm9tcf4MyCxL-Q03T0lPKI","S5kSoVcIIOJug6Y2snz5L395BKk","HjxKGFp2QHALPGIFS7QsdqGuceQ"],
  "msi-mpg-gungnir-300r-airflow-black":["4711377093194","HLwb6sGJqFEEvlKLyuH0w-9HdNA","KQwDtex84ueBz4Rf3aRPLKfiGXc","nNWQiB-s885SHG8uMPenO_YFSVI"],
  "msi-mpg-gungnir-300r-airflow-white":["4711377103855","yO64zV2BLXFzfW3mbYQByf8B6m8","InJrE3b7bLRtarDB9Kg4gohx3Bs","SMeyGspULpOOiRLaHP5vh8luWJA"],
  "msi-mpg-quietude-100s":["4719072826680","9TnoRmsIOmFsDahFLwqPmhfDYTc","NuZYJ5ZTV0uiPIJW9SsN0yeOEu4","W-OMexZ7hiJKZnH7Io7k39bIxOI"],
  "msi-mpg-sekira-100r":["4719072727505","RIsNKCLCetvpRpJ6LVDQ2B44fZE","iHlkKWWSMt4YcJ7-o-zRDLKtKOA","XJP6uxRGu5dt11FkbaN0BRV62bo"],
  "msi-mpg-velox-100p-airflow":["4719072829292","p-igAFCmvGF8PWNAnfdsVJKdlyI","raBDw0OM5Z6M8auOnoWWGL-SEUc","1sYy7oc7y1xRcuomRDShfxkvzig"],
  "msi-mpg-velox-100r-black":["4719072829315","guqeVDkD98CVA_C6EuxueHp8qaA","HygJP2Cm1lK1HTGLs1s4TXi1hs8","YetxYekr16mSJ2RoQXPrTYE5r0o"],
  "msi-mpg-velox-100r-white":["4719072970239","MHohVbf8iLWuocQ8WtgiMo7n8K0","GYUZRrfzOsNssVrwNgwzFRxEdcY","1edjm54hBXiKdu3J_6pIDIgxsdg"]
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
