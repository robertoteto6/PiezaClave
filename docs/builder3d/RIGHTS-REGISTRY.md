# RIGHTS-REGISTRY — NS011 (16/12/2026)

Registro central de derechos independiente del motor gráfico:
`public/builder3d/rights.js` + `test/builder3d-rights.test.js` (13/13).

## Esquema por activo

`assetId`, `version`, `sha256`, `manufacturer`, `mpn`, `gtin`, `variant`,
`author`, `rightsHolder`, `source`, `license`, `licenseEvidence`,
`permissions{experimentalUse, commercialDisplay, modification,
glbConversion, webDistribution, aiUse}` (true/false/null), `attribution`, `grantedAt`,
`expiresAt`, `territory`, `reviewState`, `fidelity`
(generic/dimensional/official), `identityVerified`, `geometryVerified`.

Estados: `pendiente | autorizado | restringido | revocado`.
**Ausencia de información nunca equivale a autorización**: permiso
desconocido = `null` = bloqueado. `publicationGate()` devuelve
`experimental/commercial/aiGeneration` con motivos; tests impiden
publicar restringidos, pendientes, revocados, caducados o sin evidencia.

## Auditoría de los 190 GLB propios (PCM-013..017)

Licencia vigente en `models.js`: «PiezaClave original geometry.
Commercial use and web redistribution authorized for experimental
PiezaClave integration only», con `commercialUse/redistribution: true`
en el registro de activos. **Contradicción a resolver antes de
publicar**: el texto limita a integración experimental pero los flags
dicen uso comercial/redistribución. En el registro de derechos quedan
`restringido`: experimental sí, comercial no, IA no.

Para publicación comercial hace falta autorización documentada del
titular (PiezaClave/Gabriel+Roberto como propietarios del proyecto)
que sustituya la cláusula experimental, registrada como
`licenseEvidence` con fecha; hasta entonces la puerta bloquea.

## Open Icecat (verificado 16/12/2026)

- Open Content License **1.4** (11/02/2026), apartado **10**: el
  contenido **no** puede usarse para entrenamiento ML, generación
  algorítmica de modelos ni contenido sintético automatizado; uso
  comercial en un framework de IA generativa anula la licencia.
  → Fotografías, Tours3d 360°, fichas y multimedia Icecat **nunca**
  como entrada para generar modelos IA sin autorización específica.
- Apartados 1–2: copia/distribución con aviso de copyright Icecat y
  licencia adjunta; obras derivadas bajo la misma licencia (share-alike)
  salvo fair use. Apartado 9: fair use, sin ripping ni descarga masiva
  (>1M fichas/mes).
- Multimedia: 360 = lista de JPEG (secuencia fotográfica), **no un GLB**.
  Icecat Live/Product JSON expone `tours3d` granular con tokens de
  cuenta; algunos rich media solo para revendedores autorizados.
- La afiliación Amazon/PCBox/Beep (TradeDoubler) **no** concede
  derechos de PI sobre fotos, marcas ni modelos.

## Diseño UE

Reglamento (CE) 6/2002 de dibujos/modelos comunitarios: la forma de un
componente puede estar protegida como diseño registrado/no registrado;
reproducir la apariencia exacta con fines comerciales requiere
autorización o encajar en excepciones (p. ej. reparación). Por eso
`official` exige autorización del fabricante y `generic/dimensional`
no debe copiar rasgos distintivos protegidos ni marcas.

## Puerta conectada al cargador (correcciones NS011)

`publicationGate(entry, {territory, identity, asset})` exige coincidencia
exacta de fabricante/MPN/variante/GTIN y assetId/versión/SHA-256, territorio
autorizado, no caducidad y permisos separados por uso. Experimental también
exige autorización explícita (`experimentalUse:true`) y procedencia completa;
pendiente/incompleto/caducado/desconocido queda fuera. `models.js` adjunta la
entrada a cada activo y `readEntry` llama `assertEntryUsable` antes de caché y
red en todos los `tryLoad*`; el visor declara contexto experimental/ES.
`deploymentGate()`/`registeredDeploymentGate()` verifican todo el registro
antes de un despliegue comercial: ningún restringido/pendiente/sin derechos
puede colarse (pruebas negativas extremo a extremo).
