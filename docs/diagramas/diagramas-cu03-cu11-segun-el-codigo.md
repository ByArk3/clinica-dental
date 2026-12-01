# Diagramas de CU-03 y CU-11 según el código

Este documento dice **qué debe decir cada diagrama** de Registrar paciente (web y presencial) y Registrar tratamiento para que
sea **igual al código**. Cada mensaje lleva el archivo y la función donde está; en el código, la línea tiene encima el
comentario `// [Secuencia N · M] …` con el mismo texto (buscar `[Secuencia` en VS Code con Ctrl + Shift + F).

Convención de nombres (análisis de robustez):

| Prefijo | Qué es en el código |
|---|---|
| `i_` | Pantalla de React (`frontend/src/pages` o `components`) |
| `c_` | Método del backend que resuelve la acción: controlador + servicio (`backend/src/controllers`, `backend/src/services`) |
| `e_` | Tabla de la base de datos (modelo de Prisma) |

Los cambios respecto del informe están marcados con **🔧 CAMBIAR** o **➕ AGREGAR**; lo demás ya coincide.

---

## Diagrama de Secuencia 10 y de Colaboración 10 · Registrar paciente – web (CU-03)

**Objetos (en este orden):** Paciente · `i_login` · `i_registroPaciente` · `c_registrarCuentaPaciente` · `e_usuario` ·
`e_paciente` · `e_fichaPaciente` · `i_reservaWeb`

| Nº | Desde → Hacia | Mensaje (texto exacto) | Código |
|---|---|---|---|
| 1 | Paciente → `i_login` | clic en «Soy paciente: crear cuenta» | `Login.tsx` (enlace a `/registro`) |
| 2 | `i_login` → `i_registroPaciente` | abrir | `routes.tsx` (`/registro`) |
| 3 | Paciente → `i_registroPaciente` | ingresar datos y clic en «Crear cuenta» | `RegistroPaciente.tsx` (`onEnviar`) |
| 4 | `i_registroPaciente` → `c_registrarCuentaPaciente` | registrarCuentaPaciente(datos) | `auth.controller.ts` `registroPaciente` → `paciente.service.ts` `registrarCuentaPaciente` |
| 5 | `c_registrarCuentaPaciente` → `e_usuario` | findUnique(email) | `registrarCuentaPaciente` |
| ret. | `e_usuario` → `c_registrarCuentaPaciente` | correo libre | |
| 6 | `c_registrarCuentaPaciente` → `e_paciente` | findUnique(dni) | `registrarCuentaPaciente` |
| ret. | `e_paciente` → `c_registrarCuentaPaciente` | paciente o null | |
| 7 | `c_registrarCuentaPaciente` → sí mismo | [si ya existe] coincideConFicha(paciente, datos) | `coincideConFicha` (usa `mismasPalabras`) |
| 8 | `c_registrarCuentaPaciente` → sí mismo | hashPassword(password) | `auth.service.ts` `hashPassword` |
| 9 | `c_registrarCuentaPaciente` → `e_usuario` | create(usuario) | `tx.usuario.create` |
| ret. | `e_usuario` → `c_registrarCuentaPaciente` | usuario | |
| 10 🔧 CAMBIAR | `c_registrarCuentaPaciente` → `e_paciente` | **[si no existe] crearConFicha(datos, usuarioId)** | `crearConFicha` |
| 10' ➕ AGREGAR | `c_registrarCuentaPaciente` → `e_paciente` | **[si ya existe] update(usuarioId)** | `tx.paciente.update` (vincula la cuenta a la ficha existente) |
| 11 | `e_paciente` → `e_fichaPaciente` | create(ficha) | dentro de `crearConFicha` (`ficha: { create: … }`) |
| ret. | `e_paciente` → `c_registrarCuentaPaciente` | paciente | |
| 12 | `c_registrarCuentaPaciente` → sí mismo | iniciarSesion(usuario) | `auth.controller.ts` `iniciarSesion` |
| ret. | `c_registrarCuentaPaciente` → `i_registroPaciente` | cuenta creada | `res.status(201)` |
| 13 | `i_registroPaciente` → `i_reservaWeb` | abrir | `navegar('/reservar')` |
| ret. | `i_reservaWeb` → Paciente | mostrar «Reservar cita» | `ReservaWeb.tsx` |

**Por qué 10 y 10':** el código tiene dos caminos. Si el DNI ya tenía ficha en la clínica (y `coincideConFicha` dio verdadero),
**no** se crea otro paciente: se actualiza el existente con el `usuarioId`. El diagrama de actividades ya lo muestra («Crear la
cuenta y vincularla al paciente»); la secuencia debe mostrar también ese camino.

**Nota sobre 12:** `c_registrarCuentaPaciente` representa el control completo (controlador `registroPaciente` + servicio
`registrarCuentaPaciente`); `iniciarSesion` está en el controlador porque necesita la sesión de la petición.

**Colaboración 10:** los mismos objetos y enlaces; enlace `c_registrarCuentaPaciente — e_paciente` con los mensajes
6, 10 y 10'.

---

## Diagrama de Secuencia 11 y de Colaboración 11 · Registrar paciente – presencial (CU-03)

**Objetos:** Recepcionista · `i_principal` · `i_nuevaCita` · `c_buscarPorDni` · `c_consultarDni` · `c_registrarPaciente` ·
`e_paciente` · `e_fichaPaciente`

| Nº | Desde → Hacia | Mensaje (texto exacto) | Código |
|---|---|---|---|
| 1 | Recepcionista → `i_principal` | clic en «Nueva cita» | `MenuPorRol.tsx` |
| 2 | `i_principal` → `i_nuevaCita` | abrir | `routes.tsx` (`/citas/nueva`) |
| 3 | Recepcionista → `i_nuevaCita` | ingresar DNI y clic en «Buscar» | `NuevaCita.tsx` `buscar` |
| 4 | `i_nuevaCita` → `c_buscarPorDni` | buscarPorDni(dni) | `paciente.service.ts` `buscarPorDni` |
| 5 | `c_buscarPorDni` → `e_paciente` | findUnique(dni) | `buscarPorDni` |
| ret. | `e_paciente` → `c_buscarPorDni` | null | |
| ret. | `c_buscarPorDni` → `i_nuevaCita` | paciente no encontrado | respuesta 404 |
| 6 | `i_nuevaCita` → `c_consultarDni` | consultarDni(dni) | `reniec.service.ts` `consultarDni` |
| ret. | `c_consultarDni` → `i_nuevaCita` | nombres y apellidos | |
| ret. | `i_nuevaCita` → Recepcionista | mostrar formulario del paciente | |
| 7 | Recepcionista → `i_nuevaCita` | completar datos y clic en «Registrar paciente» | `FormPaciente.tsx` |
| ret. | `i_nuevaCita` → Recepcionista | mostrar «¿Registrar a este paciente?» | `ConfirmarSiNo` |
| 8 | Recepcionista → `i_nuevaCita` | clic en «Sí» | `onSi` |
| 9 | `i_nuevaCita` → `c_registrarPaciente` | registrarPaciente(datos) | `paciente.service.ts` `registrarPaciente` |
| 10 | `c_registrarPaciente` → `e_paciente` | findUnique(dni) | `registrarPaciente` |
| ret. | `e_paciente` → `c_registrarPaciente` | null | |
| 11 | `c_registrarPaciente` → `e_paciente` | crearConFicha(datos) | `crearConFicha` |
| 12 | `e_paciente` → `e_fichaPaciente` | create(ficha) | dentro de `crearConFicha` |
| ret. | `e_paciente` → `c_registrarPaciente` | paciente | |
| ret. | `c_registrarPaciente` → `i_nuevaCita` | paciente registrado | |
| ret. | `i_nuevaCita` → Recepcionista | mostrar datos del paciente | |

**Este diagrama ya coincide con el código; no hay que cambiar nada.**

---

## Diagrama de Secuencia 6 y de Colaboración 6 · Registrar tratamiento (CU-11)

### Parte 1 · Elegir al paciente

**Objetos:** Odontólogo · `i_principal` · `i_porAtender` · `i_registrarAtencion` · `c_citasDelOdontologo` · `c_historial` ·
`c_listarTratamientos` · `e_cita` · `e_paciente` · `e_tratamiento`

| Nº | Desde → Hacia | Mensaje (texto exacto) | Código |
|---|---|---|---|
| 1 | Odontólogo → `i_principal` | clic en «Registrar atención» | `MenuPorRol.tsx` |
| 2 | `i_principal` → `i_porAtender` | abrir | `routes.tsx` (`/atencion/registrar`) |
| 3 | `i_porAtender` → `c_citasDelOdontologo` | citasDelOdontologo(odontologoId, hoy) | `atencion.service.ts` `citasDelOdontologo` |
| 4 | `c_citasDelOdontologo` → `e_cita` | findMany(odontólogo, hoy) | `prisma.cita.findMany` |
| ret. | `e_cita` → `c_citasDelOdontologo` | citas | |
| ret. | `c_citasDelOdontologo` → `i_porAtender` | por atender y atendidos | |
| ret. | `i_porAtender` → Odontólogo | mostrar pacientes por atender | |
| 5 | Odontólogo → `i_porAtender` | clic en «Atender ahora» | `PorAtender.tsx` |
| 6 | `i_porAtender` → `i_registrarAtencion` | abrir(citaId) | enlace a `/atencion/registrar/:citaId` |
| 7 | `i_registrarAtencion` → `c_historial` | historial(pacienteId) | `historial.service.ts` `historial` |
| 8 | `c_historial` → `e_paciente` | findUnique(pacienteId) | `prisma.paciente.findUnique` |
| ret. | `e_paciente` → `c_historial` | ficha | |
| ret. | `c_historial` → `i_registrarAtencion` | últimas atenciones | |
| 9 | `i_registrarAtencion` → `c_listarTratamientos` | listar(activo) | `tratamiento.service.ts` `listar` |
| 10 | `c_listarTratamientos` → `e_tratamiento` | findMany(activo) | `prisma.tratamiento.findMany` |
| ret. | `e_tratamiento` → `c_listarTratamientos` | tratamientos | |
| ret. | `c_listarTratamientos` → `i_registrarAtencion` | tarifario activo | |
| ret. | `i_registrarAtencion` → Odontólogo | mostrar datos del paciente | |

**La parte 1 ya coincide con el código.** (La pantalla reutiliza las citas que ya trajo el mensaje 3 —no vuelve a pedirlas— y
el catálogo de insumos solo se pide si el odontólogo abre «Ver y ajustar insumos», que es el flujo alterno de RN-27.)

### Parte 2 · Guardar la atención

**Objetos:** Odontólogo · `i_registrarAtencion` · `c_registrarAtencion` · `c_registrarMovimiento` · `e_cita` · `e_tratamiento` ·
`e_atencion` · `e_insumo` · `e_movimientoKardex` · `e_alertaStock`

| Nº | Desde → Hacia | Mensaje (texto exacto) | Código |
|---|---|---|---|
| 11 | Odontólogo → `i_registrarAtencion` | ingresar diagnóstico, tratamientos y observaciones | `RegistrarAtencion.tsx` |
| 12 | Odontólogo → `i_registrarAtencion` | clic en «Guardar atención» | `enviar` |
| ret. | `i_registrarAtencion` → Odontólogo | mostrar «¿Guardar la atención?» | `ConfirmarSiNo` |
| 13 | Odontólogo → `i_registrarAtencion` | clic en «Sí» | `onSi` |
| 14 | `i_registrarAtencion` → `c_registrarAtencion` | registrarAtencion(citaId, datos) | `atencion.service.ts` `registrarAtencion` |
| 15 | `c_registrarAtencion` → `e_cita` | findUnique(citaId) | `tx.cita.findUnique` (antes, la cita se bloquea con `FOR UPDATE`) |
| ret. | `e_cita` → `c_registrarAtencion` | cita | |
| 16 | `c_registrarAtencion` → `e_tratamiento` | findMany(ids) | `tx.tratamiento.findMany` |
| ret. | `e_tratamiento` → `c_registrarAtencion` | precios e insumos | |
| 17 | `c_registrarAtencion` → `e_atencion` | create(atencion) | `tx.atencion.create` |
| ret. | `e_atencion` → `c_registrarAtencion` | atención | |
| 18 | `c_registrarAtencion` → `e_cita` | update(«atendida») | `tx.cita.update` |
| 19 🔧 CAMBIAR | `c_registrarAtencion` → sí mismo | **[sin ajuste] consumoDelTarifario(tratamientos)** | `consumoDelTarifario` |
| 19' ➕ AGREGAR (opcional) | `c_registrarAtencion` → sí mismo | **[con ajuste] consumoAjustado(insumos)** | `consumoAjustado` (RN-27) |
| 20 | `c_registrarAtencion` → `c_registrarMovimiento` | registrarMovimiento(insumo, cantidad) | `stock.service.ts` `registrarMovimiento` (una vez por insumo) |
| 21 | `c_registrarMovimiento` → `e_insumo` | update(stockActual) | `tx.insumo.update` |
| 22 | `c_registrarMovimiento` → `e_movimientoKardex` | create(salida) | `tx.movimientoKardex.create` |
| 23 | `c_registrarMovimiento` → `e_alertaStock` | [stock ≤ mínimo] create(alerta) | `tx.alertaStock.create` |
| ret. | `c_registrarMovimiento` → `c_registrarAtencion` | stock actualizado | |
| ret. | `c_registrarAtencion` → `i_registrarAtencion` | atención registrada | |
| ret. | `i_registrarAtencion` → Odontólogo | mostrar «Atención registrada» | |

**Por qué 19 y 19':** el código decide qué descontar: si el odontólogo **no** ajustó los insumos, usa
`consumoDelTarifario`; si los ajustó (RN-27), usa `consumoAjustado`. Con poner la guarda **[sin ajuste]** en el 19 ya coincide;
el 19' es opcional (si no se dibuja, el ajuste queda como flujo alterno en el texto del caso de uso).

**Opcional, para máximo detalle:** el 20 se repite por cada insumo; se puede encerrar 20–23 en un marco **loop [por cada
insumo]**.

---

## Diagramas de clases de diseño (comprobación)

### Registrar paciente

| Clase | Debe tener | Estado |
|---|---|---|
| «interfaz» RegistroPaciente | `+ onEnviar(datos)` | ✔ |
| «interfaz» NuevaCita | `- dni`, `- paciente`, `- noEncontrado`; `+ buscar(e)`, `+ consultarReniec(dni)`, `+ registrarSinDni(datos)` | ✔ |
| «interfaz» FormPaciente | `- v`, `- errores`, `- porConfirmar`; `+ enviar(e)`, `+ guardar(datos)` | ✔ |
| «control» AuthController | `+ registroPaciente(req, res)`, `+ iniciarSesion(req, usuario)` | ✔ |
| «control» PacienteController | `+ buscarPorDni(req, res)`, `+ reniec(req, res)`, `+ registrar(req, res)` | ✔ |
| «control» PacienteService | `+ registrarCuentaPaciente(dto)`, `+ registrarPaciente(dto)`, `+ buscarPorDni(dni)`, `- coincideConFicha(paciente, dto): boolean`, `- crearConFicha(tx, dto, usuarioId)` | ✔ ➕ AGREGAR `- mismasPalabras(a, b): boolean` (la usa `coincideConFicha`) |
| «control» AuthService | `+ hashPassword(plano): String` | ✔ |
| «control» ReniecService | `+ consultarDni(dni)` | ✔ |

### Registrar tratamiento

| Clase | Debe tener | Estado |
|---|---|---|
| «interfaz» PorAtender | `- pendientes: Cita[]`, `- atendidas: Cita[]` | ✔ |
| «interfaz» RegistrarAtencion | `- diagnostico`, `- lineas`, `- observaciones`, `- porConfirmar`; `+ enviar(e)`, `+ guardar.mutate(datos)`, `+ actualizar(clave, cambio)` | ✔ (opcional ➕ `- ajuste`, `- motivoInsumos` de RN-27) |
| «interfaz» PiezaDental | `- denticion`; `+ elegir(pieza)` | ✔ |
| «control» AtencionController | `+ misCitas(req, res)`, `+ historial(req, res)`, `+ registrar(req, res)` | ✔ |
| «control» InventarioController | `+ listarTratamientos(req, res)` | ✔ |
| «control» AtencionService | `+ citasDelOdontologo(odontologoId, fecha)`, `+ registrarAtencion(citaId, usuario, dto)`, `- consumoDelTarifario(tratamientos)` | ✔ ➕ AGREGAR `- consumoAjustado(tx, lista)` si se dibuja el 19' |
| «control» StockService | `+ registrarMovimiento(tx, movimiento)` | ✔ |
| «control» HistorialService | `+ historial(pacienteId)` | ✔ |
| «control» TratamientoService | `+ listar(filtro)` | ✔ |

---

## Resumen de cambios para el informe

1. **Secuencia 10, mensaje 10:** agregar la guarda **[si no existe]** y un mensaje **10': [si ya existe] update(usuarioId) →
   e_paciente** (vincular la cuenta a la ficha existente). En Colaboración 10, agregar 10' en el enlace con `e_paciente`.
2. **Secuencia 6, mensaje 19:** agregar la guarda **[sin ajuste]** (y, si se quiere, **19': [con ajuste] consumoAjustado(insumos)**).
3. **Clases de diseño:** agregar `- mismasPalabras(a, b): boolean` en PacienteService (y `- consumoAjustado(tx, lista)` en
   AtencionService si se dibuja el 19').
4. **Secuencia 11 y Secuencia 6 parte 1:** sin cambios; ya son iguales al código.
