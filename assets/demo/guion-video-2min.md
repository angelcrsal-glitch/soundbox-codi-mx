# Guión Video Demo (< 2 Minutos, Plano Continuo) — Entrega 12 Dic

1. **[0:00 - 0:20] El Dolor en Calle**:
   - Toma directa del puesto con la Soundbox ESP32 alimentada por power bank USB.
   - Voz en off: *"En México, los puestos pierden 4% en terminales o sufren capturas falsas de transferencia. Con Soundbox CoDi cobran al 0% de comisión sin dar su celular bancario al empleado."*
2. **[0:20 - 0:50] Dictado por Voz y Cobro en Celular**:
   - El vendedor abre `/caja` en su celular, toca el botón de micrófono y dice: **"Cobrar 85 pesos"**.
   - Se muestra el QR dinámico CoDi en pantalla (o enlace por WhatsApp).
3. **[0:50 - 1:25] Pago Real CoDi -> Soundbox Hablando (< 3s)**:
   - El cliente escanea el QR desde su app bancaria y aprueba $1–$85 MXN.
   - Webhook firmado de Pey -> MQTT TLS -> la Soundbox ESP32 enciende LED verde, suena campanilla y dice: **"¡Pago recibido: ochenta y cinco pesos!"**.
   - Simultáneamente la pantalla del vendedor pasa a **VERDE GIGANTE (`PAGADO`)**.
4. **[1:25 - 1:50] Panel del Dueño y Contingencia Offline**:
   - Mostrar `/dueno` en otro celular con el corte en vivo y el contador de pesos ahorrados vs terminal (3.5% + IVA).
   - Activar brevemente "Modo Caída de Red", generar un cobro en cola IndexedDB y reconciliarlo al recuperar señal.
