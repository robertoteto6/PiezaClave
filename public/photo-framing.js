import {decodeFrame, frameDigits, frameStyle} from './dom-utils.js?v=3.49';

// Encuadre de las fotos de producto: dónde está la pieza dentro de la foto.
// Los lienzos de origen suelen ser cuadrados con el componente alargado o
// estrecho sobre blanco, y ajustados al hueco se ven pequeños. Con el
// rectángulo de la pieza, .photo-tile (style.css) la amplía y la centra en
// huecos de cualquier forma, sin cortarla y con tope 2,4.
//
// El rectángulo sale de `frames`, medido antes con scripts/measure-photos.mjs
// (las páginas estáticas lo llevan puesto desde el build). Si la foto es nueva,
// la app la mide en el navegador, donde la tienda lo permite: Icecat, VTEX y
// MediaMarkt envían Access-Control-Allow-Origin: *; Neobyte y Aussar no, y sus
// fotos se quedan como están. Es solo presentación: no se recorta ni se
// republica ningún binario y el visor enseña la foto entera (docs/PERMISOS.md).
//
// Cada entrada es <foto>.<rectángulo>: izquierda, arriba, derecha y abajo en
// sesentaicuatroavos y la proporción de la foto. Sin rectángulo, la foto no
// necesita encuadre (de ambiente o sin fondo blanco).
const frames = `
0005e77.13zzR 00f5ed4.25zwm 012a8e5.32zzV 013967f.21y-W 018b2cd.ECpsW 019b593.4BxuW 01b3a90.22zzX 0243906.34zxl 028a345.6Fzhf
02f2248.27zuv 0315a3c.2AzuW 0325c5a.1N-eW 0338f52.83uyW 0347f78.32yzT 034c889.32yzS 0350938.32yzS 03c9d68.86tvW 03e1abc.13-zg
03f9242.2J-jW 0464644.A0r_b 04ad3b9.3AyxW 04b4114.2I-jW 04d0169.9Bsvf 04e87f7.26-vd 05155b5.4Iynh 0527596.22zzW 053dd8b.34zxl
054271c.1H-pW 0552d5e.E7n_f 05982c0.3DyoW 05a8187.1HzkW 05a8530.3MzeW 05a9fb2.2Jzif 05d54ff.23zyh 05fa3b3.D3oyb 063c7bb.3Dyqb
064bb17.22zzW 0668c54.00__y 066f317.4GxlW 06c2725.86tvW 06fdc19.00__v 0703e2e.1JznW 070c4a0.22zzX 070f7a9.23zya 071785f.3AytW
071ccb4.C4qyf 073d383.3JzlW 07586a7.25zxi 0784863.5GxlW 0792209.6Nvpb 07eedff.91s-W 07f04f7.E3oyf 07f2254.4Jxih 07fc9f1.C6lyf
08072fc.24zxk 0820fb3.00__W 083e880.32yzQ 08887c8.91s-W 08b9218.1K-mW 08dbafa.25zwn 08e389c.22yzX 08ead21.34yxh 0941ab2.32yzS
098f119.8Hujh 09b5994.22zzZ 09c7ab9.E7nvW 0a3246f.32zzW 0a67928.11-zW 0a6f183.32yzT 0a7052c.4Jxif 0a71fb0.32yzS 0a80be8.26zwm
0aac10d.31y-W 0b20905.53wyW 0b33692.D2t-f 0b75dce.25zwp 0ba5a16.G3kzf 0bcce62.4Hxnb 0be8349.1JzlW 0c5d168.32yzS 0ca104d.01__q
0cad016.22zzW 0cb2e09.42xzL 0cc2c9e.21z-b 0ce3180.24zxk 0ce5060.22zzW 0d044d4.32yzR 0d4cba7.42xzO 0d5e69f.6BvrW 0d653a1.B6lyf
0d71327.00__o 0e36b26.32yzS 0e38c65.23zyd 0ea7053.85twW 0ea7e44.2Azuk 0ec5eb5.32yzS 0f66c12.32yzS 0f79611.3Lygb 0fd1704.32yzS
0fdf7cf.82xxP 1007ecb.49xvk 1042c4b.00__n 10c409a.H3kzW 10d18d3.6Lvhf 1106074.79usc 111070a.3Fynb 1115053.3CypW 112092a.25zwm
112788b.32yzS 1132abf.24yxo 121b0e8.24zxi 1236651.64vxT 1257e4e.7OudW 127066e.32yzP 129c2a5.I5jyW 12c101a.3KzeW 12efc6f.2Azuv
130b66c. 1326559.32yzS 132c8ff.36zwo 133beae.2Lzgc 135b9b8.32yzS 137321b.4GxlW 1379826.7AutW 139a000.23zzW 13a9a3a.25zwm
13d0599.23zyd 1417934.2EznW 1419daf.22zzX 1432ffd.1BxsW 1438077.31y-G 143cdcb.24zxm 14564f6.23zyd 14a9efd.5NweW 1522ef6.22zzW
1525cf0. 1569c58.23zyb 15db651.2FzwW 15e5644.4LxkW 15f0b30.93syb 163225b.6Hvkh 1649279.24zxi 164de6b.32yzS 167ed97.27zuv
168ce40.00__p 16f9793.3MxkW 172dee7.4Gxlb 177e633.64vxT 17b8dea.6Gvlb 17bc739.12z-X 1830f9f.38zuW 18347f4.33zyW 183c8f9.00__V
188afe9.23zyd 188b831.22zzY 188f773.32zzT 18a49af.D4oyb 18c9422.32yzS 18de171.1JzgW 18f5aa0.61yzT 18ff2c2.34wwW 1956fc3.D3pyb
19800fc.7FwtW 19832fa.33yxW 19de616.G2kzf 1a3b304.00__b 1a52f1e.H4ksW 1a81f3b.32yzS 1a89760.22zzW 1ac2766.13-yR 1ad8445.26zvr
1afd4e6.32zzU 1b04f95.D3oyb 1b24463.4Gzkf 1b472e3.32zzU 1b54624.32yzS 1b7692e.3FxjW 1c0fc81.3Aysb 1c2fdd8.94sxW 1c3759c.GRlaW
1c6ca1b.22zzX 1ca53b0.F6mvb 1cbc1be.L4gxb 1cbfcbf.25zwm 1d7efb9.3CtrW 1db78d4.24zxl 1dd9793.3LwkW 1f4f0c3.2JyqW 200f3e4.7Cuph
20324af.36yvb 205821f.0J_lW 2061bd8.61u-W 207a8c4.84suW 211b40c.F1n-f 2142127.00__q 215c4fa.25zwq 219638f.53wyZ 21c0a25.4DwsW
21c0f42.G8lub 21d3df2.2EzpW 21d8bad.B3pyf 21ea310.51v-W 2237d35.23zyf 224edc5. 22b87e3.AGttb 22be176.42xzN 22c57ec.25yxh
23017b4.23yyh 2390253.26xub 23b4770.25xxk 23cf36e.H9kzf 23d21ec.24zxh 23d3231.32yzS 23efa17.27zuv 2479fe8.50x_W 24a0079.ERueW
24ca996.93syW 24d2055.B6qvW 250e691.2N-eW 252a5d7.3Cxoc 25b3078.32yzS 25bb61f.86tvW 25bbf0f.51w-W 25bfb55.I1j-W 2638375.3Hyih
266876d.27zuu 268bd2f.ECpsW 268e68c.42xzO 26cb4e0.32yzS 2727fe8.86tvX 2731cf9.5Ewmj 27988bf.28xzn 27b14b4.5Gxmb 27ee0ba.28ztd
27fbd64.29zpW 287304a.27zuv 2917507.32yzS 2972c35.32yzP 2987d14.4GxlW 29e0ec3.3AyxW 2a44b25.23zye 2a4d1c3.32yzP 2a70fb7.4Ixjf
2a84733.26zvr 2a86e0a.83tyW 2c2a3a1.34zxm 2c4cde8.B6rxW 2c7cb7f.25zwo 2c84167.30y_W 2ca92ed.A5rwW 2d2621f.CQpbW 2d5b220.23zye
2d5ea50.22zzW 2d7353e.32yzS 2d9f961.28zty 2da1840.49usb 2e0c05e.32yzS 2e400b4.76wva 2efa8e4.32yzT 2f6fc22.5KyoW 2f819a6.26zvq
2f96d06.24zxm 2fdbb06.25zwn 307a215.D4oxb 308c124.2KynW 30a2fef.9Cspa 30f9f2e.3Jyij 310f8b2.32yzS 314c049.98stW 31a7f17.33zyd
31cb66e.5EwnW 3220d49.27zuv 3229c1e.61x-W 32608a3.00__W 3266fe3.11--W 3270829.2K--W 32850e6.27zuk 32e3fd1.02--h 3306818.6Cvpf
330e0c7.22zzW 3352cb8.5DxuR 3363e0f.G8lsb 33fdcf3.D3oyb 34128c9.32yzP 3452376.32yzS 345be87.5Eynf 34bab9f.92sze 34c99ce.D3oyb
34dd802.4HxkW 354e955.61v-W 355d5cc.00yyb 3577f6b.52xzJ 3582648.A1p_b 3604902.52wzF 366404a.42y-e 369970e.3Byqb 36ef64e.24zyR
3729d5a.27zuv 3733891.2Izpb 3733dfd.33zyd 3765013.7Cuph 376d3f6.32yzS 37c6c04.39yuW 37f7bd8.23zyg 37f9070.4Jxif 3814a4f.35zwm
3865761.22zyW 3865cbb.6EvnW 389e6c2.49yun 3901291.7Itme 3951faa.2NzeW 396e03a.65vwS 397ac22.32yzU 399303a.A8ruW 39ec47f.25zwm
39ff860.H2i-f 3a062a8.46xuW 3a238ee.15zwq 3a37ece.00__c 3a50803.71u-W 3a8d3b4.22zzW 3a9a725.22z-X 3aa461b.52wzG 3ada661.4FxmW
3ae34d4.5Awrb 3b2267c.12-zW 3b2db67.23zyg 3b3a864.4BzuW 3b47d33.0F_uW 3b4e077.32yzR 3b6cac7.32yzS 3b6e80f.00__m 3b982fd.32yzU
3ba35f5.43xxh 3ba3f43.3MzeW 3bb6bf0.32yzS 3bc1119.30y-X 3bda4ef.B0q_Z 3be6e9f.3Eymb 3c30deb.J6ivf 3c8dcf6.04_xb 3c91c06.63-xb
3cbdec9.27zuv 3cbe0ff.83tyW 3cc9df2.32zzW 3cdd566.3Hyih 3ce4d12.32yzR 3d21581.41x-W 3d3dc12.ENjgW 3d88e25.33yyb 3dbd5cd.22yyW
3df9588.2Iwrf 3e0dfeb.4Jxif 3e2cb5d.11--k 3e803e4.3IyjW 3ed1c1e.3Gxob 3eea905.31z_V 3f12c45.3Hyih 3fa5446.24zxl 3fbcc98.03_yW
3ff212c.50w_W 3ffd9b9.71uzW 4028106.4LyiW 4046dba.34yxW 4047287.32yzS 404d190.35zwn 405062c.0H_kW 4054bd8.EJniW 408e1d7.31yzQ
40969d3.22zzW 40ae898.1J-iW 40e432b.84twR 4125bad.3Fynf 415b767.72zqW 416031e.4NxdW 416e816.21z-W 4190b51.24zxi 41b81fe.53wyP
41cad2d.27zuv 421eb5d.22zzY 424a69a.6EvnW 4258786.4Jxif 42719c8.22zzX 428794d.5JviW 42b7fec.25zwn 42f5918.B3ryb 431508f.32yzR
4341652.A1r-b 434ee5a.0L_gW 439ac93.C6pxW 43f8ea5.67vuW 43ffdae.C8pub 443c663.22zzX 4449736.38wkW 446bf96.A4o_b 44837d8.35zxm
448b0d2.D3oyb 4499987.27zuv 44c3b6b.E3nyb 44cc146.3Gylb 44d7c0d.1J_ih 452c587.32yzS 4534102.34zxl 4538188.27zuv 455cb65.0K_mW
458dd82.32yzU 458def0.24zxl 45aed5b.4HvjW 4689073.25zwm 468a1f0.6Fvtb 46dd51a.E4nxb 46e1d66.32yzS 46e4e22.36yxj 47f3264.56wvb
4801d6e.H2myf 480353b.2IymW 480d118.35zuu 483e09b.72zqW 4856a20.36yub 4862f5f.23zya 48da459.F5m-f 497ac3a.24zxk 4983b64.22zzW
49d5295.L8gub 49d9b5c.21y-W 4a091eb.43xyh 4a71c8b.D3oyW 4a947fa.52wzF 4aa4e4a. 4ac80cd.32zzV 4aeeacb.23zzW 4b081ca.4Gxlb
4b113d4.1JzlW 4b4482a.96uvW 4b4d93f.28ztx 4b6ce25.3KzeW 4c45dca.4DwrW 4c6cd3f.61t-W 4c6ec2c.3CyxW 4c871aa.23zyf 4c9a28b.27zuv
4cac6d8.H4ksW 4cafcac. 4cb2659.2Fzmb 4ce1e6a.2NzfZ 4d0a80d.8Nteb 4d215dc.1C-tW 4d43fd1.D0o_R 4d489a8.5IwjW 4d6b131.32yzT
4d9ce59.1C-tW 4db53a7.71t-a 4dd4439.24zxm 4dd5444.00__- 4de527c.4HxkW 4de574e.3KziW 4de70d9.33yxW 4ecc568.3MxhW 4eef72e.24yxh
4f20115.4Bxqb 4f28d51.32yzR 4f379dc.B3qzb 4f7f2c4.32yzS 4f92769.04_wb 4fba589.76uvf 501e6a3.25zwn 5031fe0.2KznW 5049191.24zyg
50a3793.2OydW 50b3e5d.32yzS 5115a96.A3ryb 512eff6.I5jyW 514076f.43wyF 514476f.6Dvob 516fad3.23zyd 517f28f.22zzX 518549a.1Izdb
51de5c2.83tyW 5210f2d.93qwW 522ff90.61u-W 525390d.32yzS 52e7bd4.7Iurb 52f0f08.27zuv 5306e67.D2ozb 530824d.2LyhW 5334a53.3Byqp
533749d.5DukW 533906d.40x_R 533f73c.F6mvb 5369d17.36ywm 536b173.53wyW 542f03f.27zuv 546b91a.32yzS 54a1fc8.7PucW 5520c2a.22zzY
5554270.34zxm 558f8fa.0J_ih 55bf877.44xyP 55f642f.32yzR 5625a20.32yzS 5693ef3.A3ryb 56a2fa8.25zwp 56b3201.DHnkW 56bb85d.23zyg
5732989.50w_W 5787175.39ytW 5791bab.22zzW 57a3872.87suW 57ea356.86tzW 5800e20.1N-eW 5890155.22z-W 58aa33b.H9kzf 58be6ea.42xzM
58d1fba.0J_lW 5911331.32yzU 5a0024f.J6iyW 5a85d2c.4Bxqb 5a95ee5.6Mvob 5acec64.35zwn 5ad30df.D5lvf 5af118e.04_yR 5af6132.1K-lW
5ba8d2a.15_vW 5befaa6.2EznW 5bfa2cf.00_-l 5c0fa0a.4OxdW 5c3c9ed.1H-rW 5c93bad.23zzW 5cca7b3.34zxl 5cdc7e9.2IymW 5cea2a1.E5nwb
5cea5b1.00__p 5cfa962.32zzW 5d14302.91s-W 5d94a97.49xqN 5dab14a.4FxoW 5e16738.32yzQ 5e4ce48.1F-vW 5e6f98f. 5e83c92.4Extb
5e964c9.23--R 5ea18b5.14zxW 5ec019d.32zzT 5ed0cd3.15zwo 5ed13c8.79uth 5f3c465.80t-W 5f6b5f3.25zwn 5f72a4a.7NtjW 5f7bd6f.35zvm
5f99c1e.3EznW 5fd88d1.0I-kW 6004139.00__u 60287ef.25zwn 6040f55.32yzS 60c377b.43xyb 60d0edc.26zvt 60d57f5.2ExpW 60dd3ce.32yzS
610a121.03_yW 6169857.32yzS 6169f88.J1h-j 61c335b.68xuW 6228564.32yzS 624654a.4OxdW 627f2e7.22zzX 62b300f.72t-b 62c0107.23zyh
6360ef8.24zxl 6373f56.00__m 639fa25.35zwm 63a6c60.7NvdW 63ab8d5.32yzR 63b6113.4KwjW 63bcec1.F3nyf 63ce777.32yzS 63d95b0.2J-jW
6436a56.6OvdW 646f885.3KwkW 647c1da.22zzX 649b5f9.23zzW 64a4cb6.22zzW 64cc7d7.32yzS 64d56ab.0I_mW 64f8d38.24zxl 650f659.4KxhW
655c5fd.58zuW 65f0062.35zwm 65ff985.2I-hf 66143ae.35zwm 662022f.A5rwb 6630462.6PwcW 664602e.32yzR 665c7c4.75uwY 6667a21.48vuW
66e043b.32yzS 66f481a.31_xW 675323f.02_zX 676bcff.34zxl 678c54e.C0p_Z 67ebf48.D3oyb 68002df.2Jzif 681cb28.E0p_R 682f7e0.29zvj
683f123.4NyeW 68b6f80.36yvW 68cd0c4.32yzS 68d7e27.35zwm 68e94a1.25zwm 6930e9a.02_-U 693f74a.25zwm 694f837.37-zY 696547d.32yzS
6965861.35zwn 698717b. 69a792f.0K_mW 6a4130e.84ruW 6a7326f.1I-jW 6adfb4d.5LyfW 6af315e.24zxi 6b20406.32yzS 6b4299c.6Jvjh
6b50328.34zxm 6ba3768.32yzS 6bb90e4.27zuv 6bc0b42.36yvb 6c0b374.2MzfW 6c418b9. 6c4ce64.24zxj 6d75c1f.4GxlW 6d82368.42xzW
6dab265.7BvqN 6dac09e.32zzU 6daf3f8.0H_kW 6de61be.C4qyf 6dedf29.32zzU 6e2b7e8.C0p_W 6e46a75.18-uW 6eb09f6.43wzd 6f1b23e.22zzX
6f3e5ce.25zwm 6f448fc.19-tm 6f8a21b.23zyg 6f989a5.62vzW 6fa0d57.1JyoW 6fa17cd.43xyf 6fd3f78.2MzfW 7004e0f.37xvl 70467db.32yzS
704810e.23zyb 70d315c.B1w-f 70d7c5b.22--X 70f8a90.3HynW 713f4ef.26zvs 714177b.61v-W 71dfa4f.25zwm 720f221.3C-vW 721ad47.2OzdW
72342c7.E3mwf 7272995.23zyW 72aaeeb.4Jxih 72cc3ac.5Exmj 72d2f22.42xzL 72e8340.C4qyf 730cf16.22zzY 7359246.9Dqob 735b80d.B1r-W
737db03.33zyh 73ad5b7.23zye 73bda5a.22zzX 73f532b.32yzR 7493fdb.32yzS 749aa45.2J-lW 74d5d0b.25zwm 7504440.2Jzif 751046e.23zya
7515051.08zyb 751721f.32yzS 751d273.32yzR 7524bfe.22zzW 752bcb1.1F-oW 7560f0e.00__Q 75d5a62.1JyoW 760a2bc.26zvs 76a1f64.6Hvlb
76a22ec.D3oyb 7700187.4Jxif 774c718.32yyT 77661e0.3Lygb 7796882.EAoqW 77b4235.1A-yW 77d8524.32yzS 77dd46b.23zyd 77deca1.0K_hW
77e0308.93syb 7846a23.C5ozb 78a73be.60u-W 78b044c.23zzW 78fab14.0J_iW 7918b8d.32zzV 793a051.0J_iR 7951f6e.3IzgW 796406d.2LzmW
797b530.2Jzif 79af93e.CMoci 79c53b8.20-zS 79f5cd5.24zxi 7a45d18.D5lvf 7a5a9a8.7OudW 7aace10.9FsmW 7ad66f1.23yzW 7b31b98.83tyW
7b82f8d.03_yW 7b94230.9FsmW 7b94818.22zzY 7bced63.1KzoW 7be1443.0J_hR 7be71cf.00__l 7c3ada5.35zwm 7c3dd14.25zwm 7c7d4e8.2IzqW
7c887b1.32yzS 7c932e3.0H_kW 7c9676f.23zyg 7c98666.22zzW 7ca7fa8.31y-W 7cb4f9f.09_wW 7cc9527.23zyc 7cead4d.32yzS 7d12906.27yvx
7d12d46.51w-W 7d492d3.32yzT 7d5576c.48xtW 7d728ed.22zzX 7d84869.36ywl 7d91a18.2I-lW 7ddd56a.26zvq 7e1c85d.59wsb 7e2d9c7.0L_gW
7e36e35.J1h-j 7e56664.5Hwkb 7e6b9b5.21z-b 7e95f79.5Fwpf 7ecb346.09_sb 7ee4dca.2Azuk 7f05d85.5Ixll 7f31e47.G7lub 7f4c553.
7f8c2ca.00__m 802bf3c.2Jzif 80a100c.D3pzb 80d2adc.22zzX 80d4670.2IzoW 8110a02.22zzX 812947c.0G_lW 813308b.C2pyb 8168a7d.32yzT
81b54fc.4Extb 81c4e5c.27zuw 81f48be.11--c 81fd80d.32zzU 8203770.27zvl 821acd8.25zwm 821d084.22zzW 822d1e8.33yzU 825f5ea.00__s
8269f97.D3nyb 826ecf5.26ywm 82d5e7f.3MygW 82ea9e5. 83602f8.24zxh 83f7375.31y-S 841559a.23zyg 8439a03.32yzR 845632a.3Gylb
8470feb.25zwm 8479a9c.7OudW 847f55b.34yxi 8498681.24zxh 84b9c29.11zzR 84b9c65.23zyg 85088c6.E4nxb 8537fac.H9kzf 858600b.15-ws
85a7acd.22zzW 85cc804.47xuW 85e92a7.35zwm 86654ba.3DzxW 8676aba.91q-W 867ae9d.4LylW 86ed1e0.4NydW 8725465.32yzQ 873eec8.13-_Z
874ea4e.26zvt 875e833.18-tW 879b91a.E4x_W 87bacba.32yzS 87d5dfd.33yyR 8852d9e.34yxW 8871241.53wyW 888a679.27zuu 8890f8e.32yzQ
894a80b.32zzT 89679bf.D4ywf 89ac96e.31x-W 89c62da.00__v 89d702c.32yzU 89e11b7.25zwn 8a0a080.22z-X 8a14c8e.32yzS 8a263ce.32yzS
8ab6272.5FwmW 8ac4121.F5mwb 8ad21b0.B3qyb 8ad4f94.3IzgW 8b4f5bd.54vwS 8b7793a.11--W 8b8c615.3CyrW 8bd4dc8.32yzS 8c09540.22zzW
8c30a57.22zzh 8c61158.26zvs 8ca2030.15_vW 8ce5ccf.0H_kW 8d12c44.3EzlW 8d1e784.0J_mW 8d33aee.D3ozb 8d38f66.00__R 8d41d6b.B5ouW
8d7fc30.2OydW 8dc7620.84ruW 8dfbe16.32yzS 8e2f1b5.26zvt 8e5928d.23zzW 8ee2965.69vsb 8f54050.78-yg 8f6935d.21z-W 8fbd117.2AzuW
8fc0614.00__f 8fddd31.4JxmW 8ff8c31.32yzS 9018027.D5lvf 9028f32.32zzV 9065aee.23zyg 90907c1.3Aztv 90ed897.3Byqb 90f0832.81t-W
9100264.34xue 9148614.22yye 916d0ae.32yzS 91985a4.E7nub 919b2c7.71u-W 91bc7e4.22zzT 91c67a9.3JylW 92136aa.6GsjW 9243a44.26_po
924c936.32yzS 9292a9e.26zxW 92a6eff.22zzW 92ad967.23zyc 92cd471.32zzU 92f9ac1.86tvW 934b003.J6ivf 938f547.4GzlW 9397edf.1A-yW
93a416b.32yzS 93adceb.22zzW 93ecf8a.22zzX 93f2a15.F1l_W 9487368.17-uv 94d9f92.27zuu 951a179.33zxf 951fde0.1J-gW 9541870.4Gxlb
955ff6a.64vxf 956ec5f.00-_W 95bfbd8.1KzlW 95f6f5c.2MyeW 961e871.1I-jW 962a6d1.26xxn 9692976.32yzS 969e005.32yzQ 96e026d.3CyxW
96e57ee.3JziW 977a0e3.1GzsW 977fa13.69_yW 97a7c5a.E5nwb 97c7c83.3KxlW 981f854.23zyf 985bd5d.32yzU 98a72b1.64wyW 98fc791.22zzU
990c801.01__- 9943abd.5Awrh 995c3cb.2Izpb 9981875.12_-R 99bc993.32yzS 99fdf8e.5Fwph 9a3df73.25zwm 9a5cc4c.32yzS 9a61d7f.D4oxb
9a6588e.83syW 9a67a80.61v-W 9a780d8.28yrv 9b228f1.23zyg 9b53fe1.24zxh 9b8f3d6.00__t 9baf471.93ryW 9bd2723.1J-lW 9c5851d.1F-wW
9c866d7.A1r-W 9c8d9c3.32yzS 9ca4229.22z-X 9cac803.47wub 9cb48a5.25zvm 9cef698.2NzeW 9d25238.24zxh 9d416c9.2Izih 9d6012d.16-vW
9d80a45.B3oxW 9d8a6d5.0H_kW 9dcaf0c.1I-jW 9e1d343.3DyoW 9e272db.32yzS 9e5b3ff.22zzW 9e61a78.B5qwc 9e66268.1M-fW 9e9f5e8.5Bwqb
9ec18b6.B1q-W 9eff2d1.52vyW 9f4b7cc.22yyW 9fe101f.I3izW 9ff1193.F6mwf 9ff69d0.27zvw 9ffd88e.24zwm a036cee.32yzS a07a793.25zwm
a084e6a.52vzW a08bf0d.23zyg a08c61e.71u-b a08d589.03_yW a0e7061.32zzT a164e39.72uxP a1f8611.31y_W a2726c4.32yzQ a2afda2.F5mxb
a2cb5f1.27zuv a2ccbca.1K-hW a30a533.32yzS a32fd89.25zwn a335348.3FylW a353d92.34zxi a35f373.6DwnW a3a15d6.38ytb a3caee8.32yzT
a3d5033.73uyb a3fd8f1.5Fwph a40b2d1.34zxk a448136.23zye a466cc4.01z-X a4c7cd8.23zyd a53b7a7.37yub a55a38b.3JzjW a5747a1.9Bsqb
a617515.2DyoW a62be51.32yzX a64fdbb.38ytb a68532f.32zzU a69c6b3.61t-a a6c672f.A3qyW a6d8278.32yzS a6df3db.22zzW a6f608a.37zuu
a6f6442.83ryW a71be54.37-uW a720a31.4Kxob a72c328.02_zW a72fbd4.68xuW a7364f5.32yzV a7452c8.E4lwf a78366b.3CsrW a7a0f01.2Lzgc
a7b83f1.3Fymb a7c9aed.93s_f a7e8a00.E4nxb a824e6a.22zzY a83e1fa.32yzS a83f10a.D7ovW a85c80a.25zwm a89c06c.77ttW a8c29dc.3GxqW
a8e085f.84suW a99856d.25zwm a9af49a.8Ougb aa9819d.71u-W aae4318.22x-c ab231bd.17-qv ab84a78.21z-W aba8635.2JzgW abac87d.33zyf
abcde8c.86tzW abf3009.32yzS ac060a9.39ysW ac65a0b.F1n-f ad4bd30.32yzS ad7fac7.00__c ad8f5d2.3IyhW adee507.4Hymh adeef77.11-yh
ae096b2.32yzU ae47005.4IyjW ae9d82b.64vxT ae9fbc0.32zzV aeba4f1.2Lzgc af3ccad.3JzlW af8353b.39zvW af8ab38.24zzb afa1167.84twR
afcee2f.33yyW afdb28b.71t-W b06bdec.8Btqc b0b8cd0.3Lygb b0f6fce.G3kzf b14a01a.61u-W b156e0a.6Jvif b188c7e.32zzV b1eb182.3DxrW
b20db38.00__R b2497ae.72uzW b2620ef.4Oxkb b26d63a.3Gylb b271862.6Dvob b2cc1c2.42xzN b2e482b.2JzgW b2f6df0.25zwm b351e06.1LymW
b37b066.23zye b3d5a58.3Fymb b3e801f.86tvW b411bd9.39ysW b416cc8.23zyg b43db19.42xzL b49436c.E6nvb b534962.97suV b536f97.31zzS
b541d66.2NyfW b565515.64vyG b56b971.22yzW b577bed.33yzX b5bc5b4.32yzR b60ffc0.23zyg b623000.1M-fW b67736b.37xvl b6b11e5.53wyT
b6b7466.35zwm b6ba0ad.3LziW b6dd036.32yzS b6f5957.2IzmW b7012da.C0p_W b75790b.45xvh b779406.2OzdW b7b46ff.25zwo b7c8a63.46xvW
b7d536b.39zvW b7eb5ca.5Hxkb b80dcfe.2O-dW b8109a3.4Jxih b8236cf.32yzS b85862c.5Jwjh b876744.34yyW b8a300d.32yzS b8acc04.60v-W
b8c67b7.24zxj b95ad0d.32yzT b978d09.37yub b9ae345.33zyd b9e5e06.32yzS ba14e6c.32yzR ba40f8b.22zzZ ba76857.32yzS ba88023.24zxk
bb23533.37ytW bb400c0.H2m-W bb5975b.23zye bb5bddf.23zyg bbb35da.20x_Q bbc2ba2.26zvr bbc8f9e.45xwT bc419aa.32yzQ bc52c49.23zyf
bc7590b.33zxe bc77ea4.32yzS bc94137.32yzQ bc997cb.9Asud bc9fcab.D3pyb bcb4636.61v-W bcee294.23zyf bd05c00.E2nzb bd21fe8.B1r-W
bd59893.D6q-f bd65af2.25zwm bd8dd9d.32zzU bd97382.54wxW bda6dc0.23zyf bdbc40b.04zxl bdca2aa.2NzfX be28364.29-rW be2fe23.26zvs
be91744.32yzS be9c2ee.25zwm beb1004.27zuv bec6075.4Jxif bedb347.86tvX bf11ee3.23--R bf1ecbb.32yzS bf2b649.34zxk bf9a6d4.24zxi
bfe08d7.85twW bff4fb1.0J_iW c0075ba.24zyg c0128b0.5GwlW c039445.A1r-W c06959b.0B_yW c07d3bd.24zxk c08d5dc.06zvW c0992ce.84twR
c09a918.37yub c0d03f0.25zwm c0dbfef.A3x_f c119901.23zzW c12f53f.22zze c154772.3KzeW c179293.G5lvb c182a2f.83uyW c194cd5.32yzR
c1fd76d.2K_hW c22866d.09_sb c27deec.3Gzlf c29c77a.5NxkW c2db747.23zyg c301596.1J-mW c31c9d9.39xwW c3ec0ba.32yzS c3fd6e3.4Jxih
c403cf5.32zzU c41e816.56wuh c4579e5.F6mwb c46e06f.32zzV c4776fd.22zzW c48cc6d.83tyW c4929b7.30x_v c5265bb.1FztW c58d0ec.32yzS
c5a71ae.1K-mW c5ef655.6Hvlb c60f46a.34yyU c624205.35zwn c6278c2.82uyI c66a340.25zwn c67c635.D3oyb c68eee5.32yzS c6cb6a9.33yyW
c71d398.2FyrW c7c9058.6Ivqb c7d33c0.32zzV c7db8d1.21z-W c7ea426.26zwm c80313b.32yzS c8304c0.72uxP c848d43.12-zW c8a4dda.32yzS
c8b2d3e.73wyW c8eeb8c.C6pvb c91b8f6.69vsb c962398.8KuhW c999f60.2Jzif c9ae32e.A5tuW c9d3976.19-vm c9fa288.46xvd ca13483.42xzL
ca5d5bb.D4nyb cb1b65b.D4nxf cb1f040.32yzU cb920b6.91s-W cba47de.J5iyf cbbb11b.2Bzui cbc7b6a.32yzS cbe4ac0.4DxoW cbe89f3.00__n
cc4f1bd.3AyxW cc97ab5.6C-uj cca3263.32yzS cca6433.3MydW ccab52d.32yzT cd7338d.24zxk cd74956.00__i cd7f8bd.C1ozW cd94cd2.C2qzW
ce3024b.32yzR ce88321.E3nyf cf79b75.0G_pW cf86f52.84sxW cf896be.27zuu cf9223c.94ryW cfd3580.23yzW cfe222c.3CypW cfe8a49.32yzS
d003bb8.4Dxmm d010811.6FwmW d04878d.0G_pW d055b7a.00__k d0abf4e.46zwo d0cdd7c.5Bwpb d0daa05.48xtW d0e6d0d.3Hyih d11eabf.J2jzW
d13c849.92tzW d1b142a.22zzW d1c3a97.6Dztf d21381d.23zyf d25aafc.32yzS d2878b8.D2o-b d289a1b.32yzS d2e726d.32yzT d2ffb18.32yzS
d325072.6GvlW d341869.E6nwb d36760a.2IymW d3cf5cf.28ztW d45abbd.23zyb d4791bb.22zzW d4bf1e2.7OudW d4d8d2a.00__L d52718f.16zuj
d565ffa.32yzU d569f69.61u-W d579204.2Jzif d5deaf0.5LxjW d5f64d1.17-uW d636d6f.15zwo d6974d8.BOpce d6b5427.32yzR d727f18.32yzT
d74b1dc.D3oyb d760c09.B6qwb d7697cb.36ywW d77ed9a.8Nteb d7c4593.25zwn d85daac.2KxkW d8624b1.D2ozb d868d65.C2qzW d8c4c4e.13-qs
d8c4f7a.27wvb d8da2ec.EAnrW d8ee8cd.32yzS d9194f5.32yzS d923694.1F-vW d96ba61.43xyh d97dcf4.32zzX d9808fd.26zwm d99a167.I5jyW
d9dfd0f.52wzW d9e66d9.23zyd da23d29.23zye da46052.34yxh da6d131.63uyW da9eb77.32zzU dac72db.1H-wf dae9eb8.81t-W daf37f4.22zzW
db1fad3.1H-rW db3d539.25zwm db5a0fa.10__W dbd369c.5Axrh dbf366c.32yzQ dbfc297.D9kxf dc965cc.2OydW dce5ab7.23zzW dd29910.1A-yW
dd36b40.00__R dd9febb.32yzS ddebbdb.42yzP de04a42.35zwm de19b55.2F-gf de3af52.91s-b de3f65f.32yzR de48890.41x-W de56cb7.K5gvb
de82963.32yzS deb4d76.4HxlW dec8f10.32yzT def3d64.27ywW df2eb55.G2kzf df5c99a.64vxT dfbe5f2.00__W dfd509b.7MtiW dfebce5.44xwh
e029855.C4oyb e059e29.44xwh e0cf263.32xzP e0e4f28.25zwn e0eac82.00__W e0fbb43.C6pxW e13c20c.53vyG e1536b0.25zwq e16583e.01__u
e196880.22zzX e1a21a2.23zzX e1d4f9f.83tyb e1e6027.C0p_b e1ed922.35zwm e1f9862.32yzS e1faba0.32yzS e1fb353.24zwo e224ff0.1H-kW
e24a520.62qzW e2521b2.0I-kW e2544b3.3GyqW e26bdd6.84twR e290871.2KzlW e2966f8.3K-lW e30483e.27zuu e34a7f7.27zuv e37f6d0.9Asud
e3922c7.22zzW e3a415f.3DxxW e45309f.24zxl e46e040.0J_mW e4847e9.00__v e4d347b.32yzS e51418d.8EtuW e514c4e.24zxj e525aa3.3Iyih
e54ac4d.35zvs e5ee856.4Jxif e61782e.41x-W e6799ed.32yzS e688709.35zvo e761b4b.32yzS e764414.2Jzif e7dd5ce.4FxmW e7f2160.32yzT
e827b7f.22zzW e85f172.2Izgf e86b972.6BwrW e89060c.3Gzpb e8964b4.24zxl e8ec2ac.23_yc e965c86.73wyW e97c60a.32yzT e9cbe6a.26zvs
e9e53a8.7BusR ea3fdc8.31y_j ea625f1.25zwn ea7b53b.32zzU ea7bcb0.32yzS ea8964e.24zyf eaa090a.10--S eaabd78.1H-rW eac1b1a.F5mxb
ead313d.3KziW eae5167.32xzP eae6cca.4Jxih eaeee6e.33zyf eb15094.23zyg eb1dac8.32yzR eb64671.27zuw ec273d6.32zzW ec9f079.00__h
eca70a1.5KxhW ecce82f.24zxi ecdf9a1.6Dvob ed29620.32yzS eda0c8e.26zvt edcb7aa.E3nyc edf5e5a.49xsW ee57a08.F4nyf ee607a2.9FsmW
ee92529.21z-W eeb6009.69vuW ef0e167.25zwo ef5508f.12-_S ef79de9.27zuu ef7d93e.0K_mW ef83c0f.9Otea ef97598.22zzW efc9fcc.27zuv
f072f42.2C-wW f078bd0.9Asud f098f6b.C0p_b f0a73a5.23zyd f0aaa94.1IzqW f108b39.26zvs f111287.32yzS f1247e0.58w_f f140e94.D3oyb
f1578a0.A7rub f170460.25zwm f1980cf.22zya f19fac7.08-uW f1a88aa.33vub f1c8ff2.08_tb f1f3f54.32yzS f1fc66e.32yzU f1fe8de.2N-eW
f219043.34zxm f21c0ea.0B_tg f23cb9d.1D-oW f25f0b9.C2qzW f280b92.25zwp f282248.35zwn f2937db.26zvr f2a3576.3NzeW f2a4cbd.62vyh
f3097a2.24zxk f38585b.23zyf f3deb27.4NydW f3fe8f6.84twR f40164e.25zwm f49fc71.E1ozb f4bd436.F4mxb f4d2ebd.25zwo f4de6d0.I1j-W
f4e2bbb.32yzQ f521513.B1q-W f539e84.B3nwb f54538f.24wye f548a55.3Hyih f564a1a.32yzS f62c7db.4Gxlb f671c82.B1qzW f6f0b90.02-zW
f708445.43xyS f70ac83.D6lvf f74dbe0.33yyW f7ac2d4.33yyb f81d34b.24ywd f89e9be.27zuw f8c95f5.37-uW f91b1ac.32yzS f95de37.32zzU
f9724a4.7BurR f992cc7.32yzS f9cbf2d.A1s-W f9db71a.0J_lW f9e0799.3KzkW f9e7a40.3KzjW fa14376.25zwo fa14ed9.03_xh fa3fcc8.F6mvb
fa61065.32yzS fa6cd5a.18zuW fa8b420.79usc fafec15.77uub fb5cd07.82uye fbb00e1.40x-W fbc79fa.00__z fbe66b1.38ytb fbf1363.23zyc
fbf488d.24zyg fbfc3a6.22zzW fc1c02f.32zzS fc8aed1.63vyG fc8c0a0.6Bvqb fc9d683.41xzO fd03b61.4Dxop fd2e576.36ywW fd6f440.32yzS
fdbf93d.D5mvf fe5981d.93syb fec4931.6OvdW fecc372.21z_V fed72ea.D3ozb ff121a0.03--g ff192aa.00__p ff2e57b.13--R ff73989.10-_S
ff8629a.32yzS ffe805a.7ButW m1oxjua. m1oxjuq.4Jxif m29qy2x.4Kxhf m31ewm4.03_yx m33a9t3.0M_fW m33e499.0O_gW m3490ao.0M_fW
m34w181.4OyfW m34w1da.2N-eW m34w1gp.6GxjW v10mnl.58vuW v110oe.7PucW v11k0p.1C-pW v11ndv.2NzeW v11ybw.4DxqW v121gt.5GwlW
v13vd6.7OudW v15580.51v_W v1580z.GGllW v16nkc.2EznW v16nkt.C0p_W v180q9.09_sW v180ut.1O-dW v19sjt.0D_oW v19tei.6EvlW
v1a2c5.84svW v1b43z.74uxW v1cpp0.09_sW v1d2sb.B2r-W v1d7ec.4NxdW v1db51.4DxoW v1e1ln.84suW v1e2nu.73uzW v1e4v1.4NydW
v1e6vj.BQqaW v1e6vl.CQoZW v1f6b1.2H_lW v1gmsg.26zxW v1h4q3.I3jyW v1hjuy.06_vW v1iti3.E1oyW v1jvzj.CCqrW v1k89m.83vzW
v1ku4z.0D_oW v1ld2n.1KziW v1llva.I4jyW v1m7pb.92uzW v1mrw6.52w_W v1mtdj.84r_W v1n6kn.2CzpW v1n6ud.4DxoW v1n7ic.24zxW
v1o7pf.6EvnW v1obl3.97qvW v1odpj.DAqqW v1on6p.26zvW v1orr3.70u_W v1orr6.70u_W v1orrc.70u_W v1ouu8.0MzeW v1p7a6.85tyW
v1pd8h.DAqrW v1pdu0.22-vW v1q0cd.I2jzW v1q5x5.2NzeW v1q9al.9FslW v1qexr.26zuW v1qs4m.23zyW v1qs4q.22zzW v1qwrb.I3iyW
v1qxbm.9FslW v1r18v.39zsW v1r3bz.H0l_W v1r7ov.6EvnW v1r8d5.4NxdW v1rbz7.39zsW v1ref9.2NzeW v1rfv0.HCmoW v1rovn.C3pzW
v1rshn.0M_fW v1s94y.22yzW v1scar.1M-fW v1sd1c.I1j-W v1si5e.62uzW v1srqa.2NzeW v1swjg.C0q-W v1szuc.4FxmW v1t05f.3DymW
v1tmhq.46xvW v1tskv.4NxdW v1tvga.25zwW v1tvgu.3B_rW v1tvhc.3B_sW v1tvi0.3B-qW v1tvi8.3B_rW v1ty3e.77uuW v1u042.2MzfW
v1u4ln.72vzW v1u7wb.2NzeW v1u8em.DBnrW v1u9ou.1MzgW v1ufek.24zxW v1ug2v.93szW v1ug3k.34yxW v1ug3v.34yxW v1ugnu.72tzW
v1uhde.62v_W v1ukru.83vzW v1ured.24zxW v1urfy.82tzW v1uvhm.82szW v1uxbm.32yzW v1v4zq.72tzW v1vaha.64vzW v1vdg1.C3pyW
v1vdg6.1I-kW v1vgh9.2BzqW v1vl9i.1J_gW v1vlgk.2K_eW v1vnxt.A2rzW v1vny0.A2rzW v1vny6.A2rzW v1vnyc.A2rzW v1vo0h.88rtW
v1vo5v.2IzjW v1vsgq.2BzpW v1vt91.8AtrW v1vtog.2MzlW v1w1fz.65uxW v1w1ga.62v_W v1w1gb.45xyW v1w1gm.62vzW v1w1gn.62v_W
v1w1gy.35yyW v1w43z.09_sW v1wa75.66uwW v1wajh.1K-jW v1wtdv.C5p-W v1wuot.59wsW v1x32q.A5tuW v1x340.2JziW v1x364.IFjnW
v1x368.IFjnW v1x471.22zzW v1x6io.5MxfW v1x7bo.B2qzW v1x7e5.30y_W v1xf40.A5tvW v1xilv.21z-W v1xjp3.58-uW v1xssr.2BzpW
v1xt0a.48vuW v1xu1n.24zwW v1xuxv.7PucW v1y1ny.B6qxW v1y1x3.E2ozW v1y3ub.A2rzW v1ylmt.1MzfW v1ypmo.2NzeW v1z3io.C2q-W
v1zan4.CEmnW v1zani.2JziW v1zbph.A2rzW v1zdtk.2JziW v1zgtq.92t-W v1zpqs.92szW v1zpzb.70u_W v1zpzj.62uzW v1zuxk.2DzpW
v1zylr.62uzW v2083m.4MygW v209bo.62uzW v209bp.82tzW v20abe.2BzpW v20c48.D6oxW v20ggn.I5jyW v20ilq.D2oxW v20iu2.D2oxW
v20iw6.72tzW v20jqy.80u_W v20v1s.4KyiW v20w1i.2MxdW v20y1k.42wzW v214zu.2JziW v215yo.72uzW v21cso.C7rvW v21gpn.0D_oW
v21n52.70-rW v21pdj.4NvaW v21u53.1M_eW v21xlb.2MzfW v22dm8.C2ozW v22dnu.2EznW v22dnz.2D_nW v22do3.2IzjW v22dom.2EznW
v22dou.2HzjW v22dph.2KzhW v22e3a.2HzjW v22e9v.2KzhW v22hvs.32yzW v22mm6.2BzrW v22mnf.2BzqW v22mnq.72uzW v231bo.B2qzW
v234nv.2HzjW v2352l.9FslW v23sfn.32yzW v23sxt.87swW v23tc3.72uzW v23tcv.32_yW v23tdg.03_yW v23uf8.2IzlW v2402l.A1rzW
v244i2.72uzW v244ia.92szW v245g4.50w_W v245y7.4FxmW v246dh.83uzW v24na6.73uzW v24sko.3B_nW v24skw.H5rxW v24sle.H5oxW
v24ub0.1KzgW v24uph.5KxjW v24upp.6LwkW v25c6q.2HzlW v25e5d.1K_hW v25e5o.21z-W v25lg9.62vwW v25v1n.2GzlW v264oh.72uzW
v26ocy.71u-W v26olq.CCprW v26wtb.52wzW v275ro.42xzW v28qru.2RzbW v28qrv.91q-W v28qs8.B1r-W v28qu1.61v-W v28s3m.72uzW
v28so8.62v_W v28y9r.0LzgW v292ut.72uzW v2940a.2DzoW v294u3.2BzqW v29g4i.A6rvW v29h4g.3FynW v29opd.0L-hW v29r95.81tzW
v29rjz.72tzW v29uni.2MzfW v2a55m.0O_dW v2a5hd.81t-W v2aari.2FzmW v2adba.5FwmW v2adzz.2FzmW v2al5e.4FxmW v2anbs.2DxnW
v2ane7.4ExmW v2aoik.4ExmW v2ap20.3OzeW v2bm09.0K-iW v2bm5a.0J_hW v2bmar.94syW v2c1lb.51w-W v2c6a1.4NxbW v2cew9.5OwhW
v2cey0.0O_dW v2cez4.2GyoW v2cfgk.2GyoW v2cg2l.5DvoW v2chtb.2NydW v2chzh.34yxW v2ci07.2GyoW v2cioe.4ExmW v2ciq6.2OzdW
v2cit3.5DvoW v2cjlr.5DvoW v2dsle.F2nzW v2dsmt.A1s_W v2dsn5.4MxfW v2e980.73wyW v2e999.H1k-W v2efij.1M-fW v2ehvf.2MzeW
v2ehwn.2M-dW v2eif1.2JziW v2ek92.0E_nW v2ek9x.B2qzW v2eosm.2JziW v2ez5x.01_-W v2ezgz.2FzmW v2f0ub.JFinW v2f33r.1DzrW
v2f3uh.23zyW v2f9yr.BDqoW v2fnpo.A9rtW v2frm5.2EzoW v2fw9q.4OxdW v2fx77.98stW v2fxjc.62vzW v2g299.C0s-W v2g6dw.2HzkW
v2gchi.2OzdW v2gl9f.2JziW v2hfsv.2DzoW v2hftj.91s_W v2hsu7.2JziW v2idh3.4NydW v2ieix.2DznW v2iej3.2MzfW v2itwc.1C_pW
v2j1xy.23zyW v2j3pg.83tyW v2j7jr.2CzpW v2jx23.67wxW v2k4m1.37-uW v2k7cq.1M-fW v2kakh.37-uW v2kb9x.22__W v2kbuv.2FzpW
v2kqc5.21z-W v2kqd0.21z-W v2ks28.22zzW v2ks52.21z-W v2ks5w.21z-W v2kv1y.68xuW v2kvpv.82tzW v2lfmd.03_yW v2lseh.J2jzW
v2lsiy.BBwqW v2lsuv.7PucW v2m1yl.21z-W v2m62a.21z-W v2m9zb.84svW v2m9zx.2DzqW v2mcok.6K-kW v2mdz0.0C_oW v2mggs.2BzqW
v2mhbv.2ByqW v2mhpa.2BzqW v2n1v3. v2ngm3.0H_lW v2nskw.92uzW v2nuhz.C2qzW v2nv86.A3qyW v2nv8t.B5ouW v2ohar.38ztW
v2ohzd.62vzW v2pa6b.2LzfW v2pa7l.2QzfW v2pc7g.26zvW v2phnv.4LwcW v2pilr.93syW v2pjkv.2BzqW v2po71.2BzpW v2poxd.96rvW
v2psyg.6OvdW v2ptl8.2EznW v2pvxw.03_yW v2py2p.2FzmW v2q3ru.61x-W v2qhti.0N_eW v2qjrk.2JziW v2qkrr.FGmmW v2r9c3.2NzeW
v2r9t8.2JziW v2ra2q.FBnqW v2ra4t.DBtqW v2ra4x.DBtqW v2ra57.FBnqW v2rafa.6KzdW v2rafi.0K_hW v2ragw.4GxlW v2rcmh.03_yW
v2rcmo.03_yW v2rumd.2NzeW v2rveh.24zxW v2rvhb.2KzhW v2rwss.1M-fW v2ryag.62uzW v2s0x2.82tzW v2sc9d.2OzdW v2scj5.2JziW
v2scjc.2JziW v2scjj.92szW v2sck7.24zyW v2sckj.22yzW v2sd05.DDooW v2se2n.82tzW v2siy4.1N-fW v2sk4y.2NzeW v2slzc.2NzeW
v2smxd.4MxeW v2sn3n.4NxdW v2sott.2NzeW v2sqiv.87suW v2swin.1E-oW v2sx0u.6JviW v2t4c6.2FznW v2t4my.2KzhW v2t4n5.HFinW
v2t69q.59wtW v2t75c.2NzeW v2tig2.2NzeW v2tuep.4MxfW v2tvhs.2FzoW v2u0on.BBwqW v2u0rz.22zzW v2u1pp.2D-tW v2u7dm.89tsW
v2u856.HFinW v2uawt.4FxmW v2ubcq.84suW v2ubfu.22yzW v2ucik.4NxdW v2ucs1.44xxW v2ucsi.72uzW v2udpw.2MzfW v2udqt.2MzfW
v2ug3e.62uzW v2ur34.5MwfW v2ut8u.4NxdW v2uvld.32yzW v2uvlw.32yzW v2uwnu.32yzW v2ux6r.2BzqW v2uzc4.0D_oW v2v35a.3HynW
v2v4qc.0E_mW v2v4qm.0E_pW v2v5qx.0D_oW v2v5s4.0E_mW v2v5sj.0E_mW v2v692.B6rxW v2v6k5.44xxW v2v6kd.32yzW v2v6km.32yzW
v2v6ld.26zvW v2v6lp.26zvW v2v6xy.32yzW v2v76p.EBqsW v2v8so.4NxdW v2v8wi.26zwW v2v98w.EBqsW v2v9kp.0J_iW v2v9v8.BBwqW
v2vama.J2izW v2vamh.J2izW v2vd57.86tvW v2vdlk.94upW v2vej2.2EznW v2vf0w.2DzoW v2vfb5.F2mzW v2vfc0.I5jyW v2vfhj.2EznW
v2vg5k.B2szW v2vh9e.C6pwW v2vh9i.C5pyW v2vhbc.I3iyW v2vhbl.8DtvW v2vhd9.D2pzW v2vhh1.JFhnW v2vhj3.C5pzW v2vhsk.0J-iW
v2vhsq.6JvhW v2vhst.2K-hW v2vhvv.3FymW v2vi1p.3E-nW v2vi1t.2K_hW v2vi25.0JzjW v2vi52.20z-W v2vi5g.21-_W v2vi5o.25zxW
v2vi5v.21z-W v2vi60.20z-W v2vi66.68yvW v2vja2.3K_fW v2vjrt.I1l-W v2vjrw.I1l-W v2vki4.0B-pW v2vkk3.1M_fW v2vlor.4OxdW
v2vlox.2OzdW v2vls4.36yvW v2vm3d.EIpkW v2vmlz.0I-iW v2vmmz.2BzqW v2vmn1.2BzqW v2vn4v.63uyW v2vnmc.DKphW v2vnmw.2EznW
v2vnuo.BDqpW v2vob4.2DzoW v2vohn.1I-jW v2voi9.2JziW v2vpg3.2NzeW v2vpgp.A3uvW v2vq4u.2BzqW v2vqhl.63tyW v2vreh.6EvnW
v2vreo.6EvnW v2vroy.BDqoW v2vrp5.FDlnW v2vrpc.BCpoW v2vrq0.BBwqW v2vsfn.20z_W v2vsi5.6EvnW v2vsqt.24zxW v2vsx4.2FzmW
v2vt91.00__W v2vt9h.93szW v2vta8.09_sW v2vta9.1GzlW v2vtaa.2GzlW v2vthg.1K_cW v2vtyx.29-sW v2vu5y.65vwW v2vubj.KGinW
v2vuw7.A0q_W v2vv4f.1FypW v2vv96.03-wW v2vvkb.92szW vaie9.HHkpW vaj2v.2MzfW vaka6.3JxiW valnl.3FyoW vay7d.4OxdW
vb6a0.A1r-W vb8eu.0H_kW vbaz4.2DzoW vbcwf.2MzfW vbo7v.JEhnW vbpgi.5DvoW vbrwp.4GzlW vbu0j.B4q_W vbwex.C4pzW
vbxj1.A1r-W vbxrs.2K_hW vbz2h.4FxmW vcte2.0H_kW vditd.09_sW vdvny.1N-eW ve8oj.40x-W veapc.5DwnW veate.7PudW
vep5a.A1r-W verqv.0G_lW ves9r.2DzoW vfi6s.09_sW vibrq.0H_kW vled2.8BusW vmtb6.C4qxW vmxnt.88nvW vozmt.8BusW
vpwv4.88nvW vqb7u.54wwW vrmwl.5FwmW vrngk.H1k-W vrqft.ENjgW vrqi2.4OxdW vrqjb.2OzdW vrqjl.2OzdW vrqjv.2OzdW
vuln3.I3jyW vupnk.6OvdW vw70v.C2p-W vwss3.20y_W vwssm.30y_W vwst5.60v_W vwstm.70v_W vxp15.2MzfW vyxj2.2QzfW
vz25z.6OvdW vz4nl.B1q-W vzckr.0E_nW vzdio.E4nyW vzshl.0H_lW
`;

// La misma foto tiene la misma clave en todos sus tamaños de tienda. En Icecat
// cada tamaño tiene su nombre: la clave es la de la foto completa.
export function photoKey(src) {
  const [, icecat, vtex, media] =
    /^https:\/\/(?:images\.icecat\.biz\/img\/gallery\/([0-9a-f]{7})|(?:pcbox|beepes)\.vteximg\.com\.br\/arquivos\/ids\/(\d+)|assets\.mmsrg\.com\/.*ASSET_MMS_(\d+))/.exec(
      src ?? ''
    ) ?? [];
  return icecat ?? (vtex ? 'v' + Number(vtex).toString(36) : media ? 'm' + Number(media).toString(36) : null);
}

export const encodeFrame = ({x0, y0, x1, y1, ratio}) =>
  [Math.floor(x0 * 63), Math.floor(y0 * 63), Math.ceil(x1 * 63), Math.ceil(y1 * 63), Math.round(Math.log2(ratio) * 16) + 32]
    .map(value => frameDigits[Math.min(63, Math.max(0, value))])
    .join('');

const known = new Map(
  frames
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(entry => entry.split('.'))
);
// undefined si no se ha medido; null si no necesita encuadre.
export const frameCode = src => known.get(photoKey(src));
export function frameOf(src) {
  const code = frameCode(src);
  return code === undefined ? undefined : decodeFrame(code);
}

// Ancho en px al que se pinta la foto en un hueco dado: para pedir el tamaño justo.
export function framedWidth(frame, width, height) {
  const {x0, y0, x1, y1, ratio} = frame ?? {x0: 0, y0: 0, x1: 1, y1: 1, ratio: 1};
  return Math.round(
    frame
      ? Math.min((0.96 * width) / (x1 - x0), (0.96 * height * ratio) / (y1 - y0), 2.4 * width, 2.4 * height * ratio)
      : Math.min(width, height * ratio)
  );
}

// Rectángulo de la pieza a partir de los píxeles: null si las esquinas no son
// blancas (foto de ambiente) o si apenas hay componente.
export function measureFrame(data, width, height, ratio) {
  const corner = (x, y) => {
    const i = (y * width + x) * 4;
    return Math.min(data[i], data[i + 1], data[i + 2]) > 242;
  };
  if (!corner(0, 0) || !corner(width - 1, 0) || !corner(0, height - 1) || !corner(width - 1, height - 1)) return null;
  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1,
    nonWhite = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4,
        low = Math.min(data[i], data[i + 1], data[i + 2]),
        high = Math.max(data[i], data[i + 1], data[i + 2]);
      if (low >= 248 && high - low <= 18) continue;
      nonWhite++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  if (nonWhite <= width * height * 0.02) return null;
  return {x0: minX / width, y0: minY / height, x1: (maxX + 1) / width, y1: (maxY + 1) / height, ratio};
}

// Carga la foto en pequeño y la mide. También la usa scripts/measure-photos.mjs.
export function probeFrame(src) {
  return new Promise((resolve, reject) => {
    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    probe.referrerPolicy = 'no-referrer';
    probe.onerror = () => reject(Error('Foto sin permiso de lectura'));
    probe.onload = () => {
      try {
        const canvas = document.createElement('canvas'),
          ratio = probe.naturalWidth / probe.naturalHeight;
        canvas.width = 126;
        canvas.height = Math.max(1, Math.round(126 / ratio));
        const context = canvas.getContext('2d', {willReadFrequently: true});
        // Los PNG con transparencia se ven sobre claro, no sobre negro.
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(probe, 0, 0, canvas.width, canvas.height);
        resolve(measureFrame(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, ratio));
      } catch (error) {
        reject(error);
      }
    };
    probe.src = src;
  });
}

const probed = new Map();
// `src` es la foto completa, que da la clave, y `small` la que se mide si falta.
export async function frameFor(src, small = src) {
  const frame = frameOf(src);
  if (frame !== undefined || !photoKey(src)) return frame ?? null;
  if (!probed.has(src))
    probed.set(
      src,
      probeFrame(small).catch(() => null)
    );
  return probed.get(src);
}
export function applyFrame(img, frame) {
  img.toggleAttribute('data-frame', Boolean(frame));
  img.style.cssText = frame ? frameStyle(frame) : '';
}
