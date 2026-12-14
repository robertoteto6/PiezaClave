# Cobertura dimensional del catálogo para el visor 3D

Auditoría del 14/12/2026 sobre las fichas seleccionables del catálogo
(`realProducts`, excluidas `browseOnly`). Total: 5.482 fichas, 5.194
seleccionables. Nada de esto se inventa en el visor: lo no documentado se
dibuja genérico y se etiqueta como tal en la ficha de cada pieza.

| Categoría | Fichas | Datos dimensionales documentados | Genérico en el visor |
| --- | ---: | --- | --- |
| CPU | 423 | Zócalo 100 % | Tamaño del encapsulado |
| GPU | 1.193 | Longitud 100 % (145–382 mm), alto 90 %, grosor 90 % | 1 recuento verificado en ficha, 277 nombres con indicios (incluye la ficha verificada) |
| Placa | 455 | Formato 100 % (ATX 249, mATX 168, Mini-ITX 29, E-ATX 9), ranuras DIMM 100 %, M.2 99 % | Distribución de componentes |
| RAM | 579 | Módulos 100 % (1/2/4), altura 97 % (31,2–57 mm) | Diseño del disipador |
| SSD | 529 | Formato 100 % (M.2 2280/2230/2242, SATA 2,5/3,5) | Carcasa/etiqueta |
| Fuente | 550 | Longitud 100 % (100–210 mm), formato 100 % (ATX/SFX/SFX-L) | Rejilla y cables |
| Caja | 604 | Límites GPU/disipador/fuente 100 %, formatos de placa 100 %, montajes de radiador 99 % | 2 exteriores y distribuciones de ventiladores documentados, 602 genéricos |
| Refrigeración | 861 | AIO 57 % con radiador completo (largo/ancho/grosor); aire 43 % con altura (36–172 mm) | Torre: ancho/fondo/ventiladores; AIO: bomba y tubos |

## Decisiones de representación

- **Medidas estándar de formato** (definición del formato, no del producto):
  placa ATX 305×244, mATX 244×244, Mini-ITX 170×170, E-ATX 305×330;
  fuente ATX 150×86, SFX/SFX-L 125×63,5 (ancho×alto); DIMM 133,35 mm de
  largo; M.2 según su código (2280 = 22×80); SATA 2,5/3,5 pulgadas.
- Los perfiles de [Black Solid](https://www.fractal-design.com/products/cases/pop-series/pop-air/pop-air-black-solid/) y [Black TG](https://www.fractal-design.com/products/cases/pop-series/pop-air/pop-air-black-tg-clear-tint/) aportan ancho, alto y fondo de 215 × 454 × 473,5 mm, frontal de malla, lateral de acero o cristal y dos Aspect 12 delanteros y uno trasero. En caso de necesitar más espacio se informa de la envolvente ilustrativa. El montaje inicial permite usar las medidas exteriores. La posición de cada pieza interior sigue siendo aproximada.
- La [ASUS DUAL-RTX5070-O12G](https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5070-o12g/) tiene dos ventiladores Axial-tech. Consulta de las tres fichas el 14/12/2026. El emparejamiento se realiza por referencia completa. No se modifican los datos comerciales.
- **Ventiladores GPU:** si el nombre comercial lo declara de forma
  inequívoca (Dual/Twin/2X = 2, Triple/Trio/3X = 3, Single Fan = 1) se
  usa ese número y se registra como «en el nombre comercial»; en caso
  contrario 1/2/3 estimado por longitud, etiquetado genérico.
- **Rasgos documentados adicionales usados en el modelo:** conector de
  alimentación GPU (16/8/6 pines y su número; tipo exacto de 16 pines no inferido), núcleos/hilos/TDP de
  CPU, zócalo/memoria/ranuras DIMM y M.2/puertos SATA/Wi-Fi de placa,
  capacidad/velocidad/CL de RAM, capacidad de SSD, vatios/modularidad/
  eficiencia/versión ATX/conectores de fuente, bahías 3,5″/2,5″ y
  montajes de radiador de caja, grosor de ventiladores AIO y perfil bajo
  de disipador por altura documentada. El registro por componente
  (`componentRegistry`) expone fidelidad, medidas usadas, rasgos, datos
  documentados y datos genéricos/ausentes. **AIO:** número/tamaño deducidos de la clase nominal
  (240 = 2×120, 280 = 2×140, 360 = 3×120, 420 = 3×140).
- **Color:** solo si el nombre comercial contiene White/Black/Blanco/Negro/gris/silver
  (caja 515/604, refrigeración 544/861, RAM 185/579, GPU 157/1.193,
  fuente 106/550, placa 13/455). Sin esa palabra, paleta neutra.
- **Holguras:** se usan las filas de `realClearances` del configurador
  (gráfica, fuente, disipador y, cuando la caja los documenta, alto y
  grosor de gráfica). Estados: margen nominal, sin margen, supera el
  límite, no documentado, formato no admitido y AIO (posiciones de
  radiador). El visor nunca convierte un «no documentado» en un «vale».

## Fidelidad resultante típica

- Parametrizada: GPU con las tres medidas, RAM con altura, fuente, AIO.
- Parcial: placa (formato), SSD (formato), caja (límites), torre de aire.
- Ilustrativa: CPU y cualquier pieza sin sus datos clave.
- Exacta GLB: ninguna todavía (registro vacío; ver contrato Media Studio).
