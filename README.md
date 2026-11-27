# StatUp

StatUp (antes Plan 12 Semanas): entrenamiento de 12 semanas con estilo anime shonen —misiones diarias, rangos de E a S, jefes semanales, títulos, tienda, amigos y rival—, hecho a la medida de mi equipo
(barra olímpica, barra recta, barra Z, mancuernas de 2,5 a 12,5 kg, pesas
rusas de 5 y 10 kg, rack con barra de dominadas, banco regulable y bicicleta
estática).

**Web:** https://rccristhian.github.io/plan12/

## Qué hace

- 6 días por semana: Upper A, Lower A, bici en Zona 2, Upper B, Lower B y
  acondicionamiento sin impacto (cuidando el tobillo con placa).
- 3 fases (Base, Volumen, Intensificación) con descargas en las semanas 4, 8 y 12.
- En cada sesión registras peso y repeticiones por serie. Al marcar una serie
  arranca el temporizador de descanso recomendado.
- Al terminar evalúas la sesión (de muy fácil a muy duro), cada ejercicio, y
  cuál fue el más duro y el más fácil. Con eso recalcula carga y repeticiones
  de cada ejercicio para la próxima vez (doble progresión con los discos que
  tienes de verdad).
- Informe semanal con recomendaciones, peso corporal, medidas, pruebas de la
  semana 0 frente a la 12, historial y hábitos diarios.
- Animación de cada ejercicio y enlace a vídeos de la técnica.
- Código secreto de 4 dígitos al entrar (el mismo estilo que Acyz Lab).

## Datos

Usa el mismo proyecto de Supabase que Acyz Lab, así que sirve la misma cuenta.
Cada persona solo puede leer y cambiar su propia fila. También se guarda una
copia en el dispositivo para que funcione sin internet.

### Puesta en marcha (una sola vez)

1. Supabase → **SQL Editor** → New query → pega `supabase/plan12.sql` → **Run**.
2. Supabase → **Authentication → URL Configuration → Redirect URLs** → añade
   `https://rccristhian.github.io/plan12/` (para entrar con Google y para los
   correos de confirmación o cambio de contraseña).

Sin esos pasos la app funciona igual en modo «sin cuenta», guardando solo en
el dispositivo.

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | La app completa (estilos, plan, progresión, animaciones) |
| `pin.js`, `pin.css` | Código de 4 dígitos con animación (de Acyz Lab) |
| `config.js` | URL y clave pública de Supabase |
| `vendor/supabase.js` | Cliente de Supabase |
| `supabase/plan12.sql` | Tabla y reglas de seguridad |

### Amigos y rival
Para activar amigos: Supabase → SQL Editor → pega `supabase/social.sql` → Run.
