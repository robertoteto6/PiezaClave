// Portada de cada producto: qué foto de la galería Icecat va primero.
// Icecat pone a menudo como principal una composición con la caja del
// producto, y en la tarjeta la pieza queda pequeña. Aquí se indica, para esas
// fotos, cuál de la misma galería enseña la pieza sola. Solo cambia el orden:
// las fichas y los datos de Icecat no se tocan y no se pierde ninguna foto.
//
// Cada entrada son 12 cifras: las 6 primeras del nombre de la foto principal
// de Icecat y las 6 primeras de la que debe ir delante. Si una de las dos deja
// de estar en la galería, se mantiene el orden de Icecat. Elegidas a mano el
// 2026-12-22 y, para las fotos nuevas, el 2026-12-28 (test/photo-covers.test.js vigila que sigan vigentes).
const pairs = `
00397c135b9b 0124f34cb265 016655e46e04 01cfaf3b2267 01d9bf23d323 028f44774c71 02a374696586 03566277e030
037ce8a08bf0 03dda8c2db74 03f24c4c6cd3 047e50c182a2 04a9b8969297 056ebb7ca7fa 057a77ef9759 05c35dedcb7a
070472924c93 0768e9205821 08229f56b320 0887e673ad5b 0893b4452c58 0917f4ff192a 094a3577661e 094a8bc194cd
0970f02d5ea5 09fc7f977a0e 0a32e3ef7d93 0aa18f9e61a7 0ac76096e57e 0b518518347f 0bec9808dbaf 0c06909a6588
0c181f21ea31 0cec4d5fd88d 0d027468e94a 0d5b3d8ad21b 0ddb65647c1d 0ded143eea90 0df10da89c06 0e3e43d6b542
0f65bdf564a1 0ffcc15a85d2 100c3c219638 10ddc0a1f861 11019619832f 11b384b411bd 13cafcd9194f 13f5b4ae9fbc
1404ed76a22e 1455dce6799e 14d0925f6b5f 15e6c23ed1c1 16783df9e7a4 171049894a80 1783f8555427 178d54b5bc5b
17d377a78366 17e210386576 180c8646e1d6 18702433fdcf 19a12e3733df 1ab5ce84b9c6 1ae01f8fddd3 1b5e2f446bf9
1b78fee827b7 1bd4582237d3 1bd7b5443c66 1bf50f514476 1c4ea6168ce4 1c6b639e9f5e 1cf9fb67ebf4 1d2c917c3dd1
1da2f34de70d 1dac384983b6 1dc844b6dd03 1de933bd9738 1e02951db78d 1ea53f68cd0c 1f246a3be6e9 1f5d2ab27186
1f6daaaae431 21397d56bb85 22051b1afd4e 22fb4d18f5aa 23e12c3b982f 25707b13a9a3 277a58e89060 278d5ffc1c02
27b901822d1e 2808d38a0a08 280f42c66a34 29b54d15db65 2a12e605a818 2b9d0e4046db 2bf110cfe8a4 2bfff5525390
2cdefbc3ec0b 2cf241aa9819 2cf520a35f37 2d6c6ad77ed9 2e277b330e0c 2eabb2d25aaf 300d447ecb34 3013de3cc9df
30e0c05ea18b 313825b2497a 31fd3815f0b3 334aded9808f 3385e8a7364f 33c695c0d03f 33ebf0714177 34c1f1d8c4f7
34da4cc7c905 35389663ab8d 358ec68ff8c3 36c4a7d2878b 37039abc9fca 38090c39ec47 381435ed2962 3815d56f1b23
38db6518c942 3905367e1c85 391fc7a40b2d 39493e6040f5 399fe34d489a 3a0c15591133 3bc63463ce77 3cf65650b3e5
3da5a5e2521b 3dce07555427 3dcfff501e6a 3e02f5c58d0e 3e8ebdc848d4 3ebc3c93a416 3ebd69589015 3f3a84121b0e
3f9e0e9dcaf0 3fe195034c88 413606b6b11e 4163687c9676 41e8147c9676 41eba9214212 42193f5cea2a 4254eae3922c
42e091af8ab3 43814b369970 4393328fc061 4394037ad66f 43ccf40be834 448a7b916d0a 4494acf17046 44d036ac060a
4544d1a53b7a 45bb008470fe 45d4474ecc56 47a3407f8c2c 4834f6c4579e 49089ebcee29 4925f604b411 49bdc1826ecf
4af9e387bacb 4b3ca05cea5b 4ba8c1a07a79 4bb5e278a73b 4c2c056b2040 4ce139b9ae34 4dbd380ec5eb 4f8e448a263c
505885b60ffc 507c9d3a9a72 51ff564b113d 52f848468a1f 53bd69616985 53be1b63b611 5412a8e761b4 5430020cad01
548542abf300 54cfc67b31b9 558f0a358264 5598ae4f7f2c 5601619f4b7c 56e1a2dec8f1 56f924d289a1 5703bc951fde
572839c67c63 5796d35800e2 57d83dd92369 57e26900f5ed 5800c8fbf136 58c5f28f6935 597254b8acc0 59cf1c139a00
5afa5d42f591 5bde64b3d5a5 5c303bd569f6 5c3edf70f8a9 5c754fe89060 5c84535334a5 5c91cc31a7f1 5ca8a9cbe89f
5d349b8852d9 5ef66a8d12c4 61da235af613 61ea0305d54f 61fc26444973 62b6e9cf86f5 63b4bb7524bf 642c33c0075b
6458b5afdb28 6488c63dbd5c 64982f841559 649c414d0a80 6545c404d016 657d1e345237 667cfb7cead4 66b0be8b8c61
6751197f05d8 67ad77d760c0 684f5a872546 686890ab84a7 68938a5e83c9 6896435306e6 689780431508 689fa7b351e0
68d489517f28 690373995c3c 6a67b740969d 6ca218f62c7d 6df64f2987d1 6e76627e5666 6e991673f532 6ea37aa2cb5f
6f589c2061bd 6f5f79d4791b 6fc1ce4f2011 6fdb31649b5f 702ae618ff2c 70f0f7b0b8cd 714dce1c2fdd 7279e171dfa4
72bf48821d08 735cc5ef7d93 74314bf74dbe 746192c403cf 746cc71f4f0c 74a157954187 74f11bd21381 74f71a64cc7d
75bad53b6cac 7613a4063c7b 769c5081b54f 7740190a6f18 77518392ad96 77d386fbf488 77f1e960dd3c 781756a68532
78d64060287e 791156132655 7979f27493fd 79f7fc1cbfcb 7a017f9e5b3f 7a3d1e9c5851 7aa234d7c459 7aa5fe112788
7aa709c46e06 7b0dd23b4e07 7b620c404d19 7d1359ecdf9a 7d7196a3caee 7d8ad33bc111 7e076dc7ea42 7e28a36373f5
7e47d184b9c6 7e9842693f74 7ef9cd0a6792 7f185d99bc99 7f29ed44cc14 80a7a5310f8b 81063ea64fdb 81c34224d205
825b2ff140e9 826ca1b14a01 82c1c20bcce6 833e4ea720a3 838b07f1fe8d 83b7403b2db6 841f442d7353 842be544837d
84d37c522ff9 854da82c2a3a 85ce9293adce 8624dde8964b 863cba6b5032 865d4e08e389 8674311a81f3 8770f93ae34d
891df8c5265b 893abefe5981 893dcf79c53b 8979f8a036ce 89ae91e514c4 8aa431b56b97 8b3bc78470fe 8b570d64a4cb
8be8c792cd47 8bf53c18a49a 8c64c595f6f5 8c65da7d728e 8cbbb877d852 8e477297c7c8 8e7ce5eb1dac 8f1858622856
9087a9252a5d 91163c4856a2 91748cdce5ab 91791f035093 9219f4bd65af 921b58c8a4dd 9362f1e61782 93c08e76a1f6
93e262a466cc 94037137f7bd 94860458be6e 94a131bda6dc 94d824d727f1 95e0248b7793 95ef99bd65af 965363d9e66d
9662317cc952 96c537e1f986 97235201b3a9 97431f1432ff 97fe76b8a300 98bc8092136a 98e4226c418b 98fefbf21904
99c30476a1f6 9a3dc6f1f3f5 9b2088fa6106 9b765387d5df 9c4950b416cc 9c57afa7b83f 9cafda9a5cc4 9d1c1a5acec6
9e2a28eaa090 9e55c12c8416 9f53c6a07a79 9f6532d8ee8c 9ff5b4eb1509 a0239da99856 a04629ba7685 a0d702291750
a117a83bb6bf a20c023fa544 a2c631070c4a a32b75cbc7b6 a4e8fa7918b8 a51aef89d702 a52543b536f9 a5691b969e00
a62d05d0cdd7 a667cb95bfbd a68df7e1faba a78c72cb1f04 a797b425b307 a865396ba376 a883c13b6e80 a956c9a3a15d
a9aba9c96239 a9d2e9404728 ab876cea7b53 abb1273ffd9b ac9ade0fd170 ad22b2112092 ad729ebe9174 ad7ddd0e36b2
adaa887cb4f9 af06adc06959 af1e02849868 af26630347f7 af8676ba14e6 afde6f5a95ee b02e54751d27 b04c02a85c80
b127f2fbfc3a b13496f91b1a b1ecc04d6b13 b4273a4f28d5 b5130aa83e1f b57cf1c11990 b59aed1419da b5a61bc4776f
b5bf283e803e b61c29d85daa b65de0d2ffb1 b681f2de4889 b6dda6530824 b800105f72a4 b8dae0682f7e b938a51d7efb
b981a25f3c46 b9f9c2ccab52 ba0c7180d2ad ba67d7f19fac ba7b706adfb4 ba8c827f31e4 bad94a455cb6 bb22141a8976
bb9ccb4190b5 bd498aa6d827 bd4e1242b7fe bd6e650d044d beb47ef21c0e bf9e581007ec bfe1b59ca422 c07461b26d63
c0c0cbc71d39 c0d7b1eb1509 c1a288cf79b7 c2b8fe3a37ec c2e1c38dfbe1 c2e5fcde8296 c3b6f9e4d347 c4b22b8110a0
c4f4e542b7fe c51fe74aeeac c57e1c4cafca c584788a14c8 c5af9a751721 c6951afbc79f c69e55b49436 c71fe40f66c1
c8432c3266fe c8cc34bc52c4 c8d50c013967 caaa1bae096b cb91d70c5d16 cbaea4ff7398 cc484c05fa3b cd09475693ef
cd22891569c5 cd88f65115a9 cdc7c349d9b5 ce81963bda4e ce84338bd4dc ce880fb1eb18 ceeb1789ac96 cf009af11128
d20dda58d1fb d28288c30159 d28cead97dcf d302a79065ae d30ff6bf2b64 d31c02078486 d3a23be19688 d3e9ddbb5bdd
d41d8d93ecf8 d509cd8d33ae d553c4079220 d5e3538e5928 d72ad0064bb1 d72d95fbe66b d7d75442719c d7f9195800e2
d862760f7961 d8d52a03e1ab d8fd5d1132ab d9a5b4c91b8f d9e00b6360ef daeaa8db3d53 db23eb5c93ba dc00449e272d
dc0ffe516fad dc81e6fc8c0a dd1f9dc7ea42 debde664d56a df23f1ea7bcb dfc413daf37f dfd5983b2db6 e05829e1a21a
e17090867ae9 e18f92e97c60 e284bb9c8d9c e3527d1b04f9 e359e8376d3f e3fa48bf1ecb e43f22c5a71a e468cc0aac10
e49788b87674 e49a485625a2 e4a3daa72c32 e632b6434165 e746008d1e78 e797a383f737 e7ca5f9a67a8 e8a76aa40b2d
e99a4016f979 ea7a2268e94a ea9056f21904 eae2012c2a3a ec9da762c010 ee3f6552e7bd ef8e881522ef efffceb9e5e0
f060923d2158 f0d78cc5ef65 f0f1bcb95ad0 f311a80a80be f319ac373389 f3bad3ba8802 f4c8e0dfd509 f5b7b266e043
f640ecc48cc6 f67b0e90f083 f6bb195e6f98 f6d2b2ca5d5b f7ce9817bc73 f80487071785 f89110188f77 f8af435e1673
f8ee7a80a100 f964559ffd88 fa7c8b646f88 faa65e7c887b fb6c0d7c3dd1 fb767b7d91a1 fbcb47164de6 fbd314458dd8
fc5d90497ac3 fd61e80a71fb fdd88cc7db8d fe82c8390129 ff2749f6f0b9
`;
const covers = new Map(pairs.trim().split(/\s+/).map(pair => [pair.slice(0, 6), pair.slice(6)]));
const key = photo => photo.src.slice(photo.src.lastIndexOf('/') + 1).slice(0, 6);

export function withCover(image) {
  const wanted = image?.gallery && covers.get(key(image)),
    at = wanted ? image.gallery.findIndex(photo => key(photo) === wanted) : -1;
  if (at < 0) return image;
  const {src, thumb, medium, gallery, ...identity} = image,
    main = {src, thumb, ...(medium ? {medium} : {})};
  return Object.freeze({...identity, ...gallery[at], gallery: Object.freeze([main, ...gallery.filter((_, i) => i !== at)])});
}

export const withCovers = images => Object.fromEntries(Object.entries(images).map(([id, image]) => [id, withCover(image)]));
export const coverPairs = covers;

// Las fotos de Icecat llegan después de pintar: rellenan los huecos y sustituyen
// a la foto de tienda provisional, para que la principal sea siempre la misma.
// Vive aquí porque este módulo ya está cargado cuando hay fotos de Icecat.
export function hydratePhotos({grid, summary, realById, cardPhotoArea, summaryThumb}) {
  const provisional = el => !el.contains(document.activeElement) && Boolean(el.querySelector('img[data-feed-merchant]'));
  for (const card of grid.querySelectorAll('.real-card[data-part-id]')) {
    const part = realById.get(card.dataset.partId),
      area = card.querySelector('.real-card-photo-area');
    if (part?.image && area && (area.dataset.photoState === 'empty' || provisional(area))) area.replaceWith(cardPhotoArea(part));
  }
  for (const row of summary.querySelectorAll('.real-summary-row[data-part-id]')) {
    const old = row.querySelector('.real-thumb-btn'),
      part = realById.get(row.dataset.partId);
    if (!part || (old && !(part.image && provisional(old)))) continue;
    const btn = summaryThumb(part, row);
    if (!btn) continue;
    old?.remove();
    row.classList.add('real-summary-row-photo');
    row.prepend(btn);
  }
}
