<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Lo que revisan las tiendas

No es asesoría legal y las normas cambian: lee siempre la versión vigente en los enlaces oficiales.

## Normas oficiales

- App Store Review Guidelines (Apple): https://developer.apple.com/app-store/review/guidelines/
  - Apple rechaza apps que imitan a otra (sección de diseño sobre copias) y metadatos con nombres de terceros.
- Centro de políticas para desarrolladores (Google Play):
  https://play.google/developer-content-policy/
  - Google Play pide no suplantar a otras apps ni usar sus marcas en el título, el icono o la descripción.
- Ayuda de metadatos de App Store Connect:
  https://developer.apple.com/help/app-store-connect/reference/app-information/app-information
- Ayuda de la ficha de Google Play: https://support.google.com/googleplay/android-developer/answer/9859152

## Lista antes de mandar a revisión

- [ ] `ficha.mjs` sale con 0 (largos, reclamos, emojis, palabras clave, sin el nombre de la original).
- [ ] Capturas de TU app en los tamaños que pide cada tienda; ninguna captura de la original.
- [ ] Icono propio que no recuerda al de la original (pasa el barrido de `marca-propia`).
- [ ] Etiquetas de privacidad llenadas con lo que la app de verdad recolecta.
- [ ] Aviso de privacidad publicado y enlazado.
- [ ] Borrado de cuenta desde la app, si hay cuentas.
- [ ] Cuenta de demostración con datos de prueba para quien revise, y notas de cómo probar el recorrido principal.
- [ ] Cuotas de las cuentas de desarrollador: `s/d`, con el enlace oficial de cada tienda; no se escriben de memoria.

## Si te rechazan

Lee el motivo, corrige solo eso y responde en el centro de resoluciones con calma y datos. Anota el motivo en
`memoria/aprendizajes.md` para que no se repita.
