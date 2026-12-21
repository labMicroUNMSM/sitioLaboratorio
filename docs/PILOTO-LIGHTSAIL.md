# Piloto privado de siete días

Edward opera infraestructura, facturación, accesos y copias. El piloto usa datos de muestra. La cuenta de invitado de la web y la cuenta de editor de Payload tienen contraseñas distintas. Contacto y Únete llegan a Solicitudes. Durante el ensayo el correo saliente está deshabilitado.

## Propuesta pendiente de autorización

Virginia del Norte (us-east-1), una instancia Linux/Unix con IPv4 pública estática asociada, 2 vCPU, 4 GB RAM, SSD 80 GB, un bucket Lightsail privado de 5 GB para copias cifradas. PostgreSQL 16 y MinIO en volúmenes locales independientes. HTTPS directo con certificado de IP de Let's Encrypt. Sin distribución, dominio ni cambios DNS.

| Concepto en USD | Siete días | Mes completo |
|---|---:|---:|
| Servidor, 168 h × 0,03225 o tope mensual | 5,42 | 24,00 |
| Bucket, presupuestado por mes de facturación | 1,00 | 1,00 |
| Certificado y distribución | 0,00 | 0,00 |
| Otro servidor idéntico para restaurar, 4 h | 0,13 | 0,13 |
| Total estimado con restauración | **6,55** | **25,13** |

Estimación antes de impuestos, sin créditos, exceso de transferencia, snapshots adicionales ni conservación posterior. Si el piloto cruza dos periodos, reservar otro dólar para el bucket. Confirmar oferta regional, cuotas, IP y precio mostrado en la cuenta antes de crear. [Tarifas Lightsail](https://aws.amazon.com/lightsail/pricing/) · [Catálogo regional de AWS](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonLightsail/current/us-east-1/index.json).

## Arranque autorizado

Linux x86-64 con Git, Bash, Python 3, OpenSSL, GnuPG, Docker y Compose ≥2.24.4. Ejecutar como operador de Docker. En una sesión de Bash introducir la IPv4 pública asociada. La revisión fijada identifica la aplicación del informe. Usar una carpeta privada en disco persistente. Restringir SSH a Edward, abrir TCP 443 para los invitados y TCP 80 para validación ACME. Usar la IP de Edward para 443 durante el alta y la restauración. Si hay direcciones fijas, autorizar después la IP del contratante. El puerto 80 solo lo usa el validador temporal de Certbot. Aplicar las reglas también a IPv6. La app, PostgreSQL y MinIO carecen de puertos publicados.

```bash
set -eu
export REV=eb73f296a6bacc62e895ff8ce6fb3eb066f53052
read -rp 'IPv4 estática asociada al piloto: ' IP
git clone --branch staging/piloto-privado https://github.com/labMicroUNMSM/sitioLaboratorio.git
cd sitioLaboratorio
git checkout --detach "$REV"
export PILOTO_STATE="$HOME/piloto-privado"
bash deploy/piloto/control init "$IP" 443 0.0.0.0
bash deploy/piloto/control invitar edward
```

En la estación Linux x86-64 de Edward con Docker, usar el mismo checkout. El estado temporal de compilación crea secretos independientes fuera del contexto de Docker. Los archivos privados del VPS se quedan en el servidor. Usar la llave de SSH de la instancia y comprobar su huella antes de transferir.

```bash
set -euo pipefail
export REV=eb73f296a6bacc62e895ff8ce6fb3eb066f53052
git checkout --detach "$REV"
export PILOTO_STATE="$HOME/compilacion-$REV"
test -f "$PILOTO_STATE/runtime.env" || bash deploy/piloto/control init 127.0.0.1 443 127.0.0.1
bash deploy/piloto/control build
read -rp 'Destino SSH, por ejemplo ubuntu@IP: ' HOST
docker save "laboratorio-piloto-app:$REV" "laboratorio-piloto-minio:$REV" | ssh "$HOST" docker load
```

Repetir el transporte para el servidor de restauración. Confirmar espacio para una copia temporal de ambos volúmenes. Compilar en la estación evita dimensionar el VPS para el pico de Next y Go. El operador del VPS debe poder ejecutar Docker. Para otra sesión en el servidor, volver al directorio del repositorio y exportar de nuevo `PILOTO_STATE`.

Con Certbot ≥5.4, configurar el temporizador de renovación. El certificado corto dura unas 160 horas. En el servidor Ubuntu, instalar el siguiente hook bajo el usuario indicado. Adaptar las rutas si cambia el directorio de instalación. El operador conserva acceso de administración sobre Docker. Verificar que el nombre del certificado en la renovación sea piloto.

```bash
sudo install -d /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/instalar-piloto >/dev/null <<'HOOK'
#!/bin/bash
set -eu
export PILOTO_REV=eb73f296a6bacc62e895ff8ce6fb3eb066f53052
test "${RENEWED_LINEAGE##*/}" = piloto || exit 0
export PILOTO_STATE=/home/ubuntu/piloto-privado
install -m 644 "$RENEWED_LINEAGE/fullchain.pem" "$PILOTO_STATE/puerta/"
install -m 600 "$RENEWED_LINEAGE/privkey.pem" "$PILOTO_STATE/puerta/"
if test -f "$PILOTO_STATE/.preparado"; then
  bash /home/ubuntu/sitioLaboratorio/deploy/piloto/control tls
fi
HOOK
sudo chmod 755 /etc/letsencrypt/renewal-hooks/deploy/instalar-piloto
sudo certbot certonly --standalone --preferred-profile shortlived --ip-address "$IP" --cert-name piloto
bash deploy/piloto/control up
bash deploy/piloto/control estado
bash deploy/piloto/control logs
sudo certbot renew --dry-run
systemctl list-timers --all | grep certbot
curl -sS -o /dev/null -w '%{http_code}\n' "https://$IP/admin"
curl --user edward -fsS -o /dev/null -w '%{http_code}\n' "https://$IP/equipo"
read -rp 'Correo de Edward para el primer registro: ' CORREO_EDWARD
```

Exigir 401 sin invitación y 200 en Equipo con ella. Validar la fecha de vencimiento el día 1 y que haya cambiado el día 5. Si el temporizador no está activo, configurarlo antes de invitar. Verificar el certificado en Chrome y respuesta 401 por la IP desde otra red antes de registrar al primer usuario. Edward abre /admin protegido por su invitación, registra su cuenta y ejecuta `bash deploy/piloto/control admin "$CORREO_EDWARD"`. En la siguiente sesión vincula su autenticador y confirma el primer código. Guardar en un gestor cifrado fuera del VPS una segunda copia del secreto de vinculación y los datos de acceso. Ensayar un inicio con esa copia. Una vez validada la restauración, crear al editor en Usuarios con rol editor y ejecutar `bash deploy/piloto/control invitar contratante`. Enviar ambos accesos por canales privados. Si se pierden teléfono **y** copia del autenticador, el proyecto carece de recuperación autoservicio del único administrador. [Certificados para direcciones IP](https://letsencrypt.org/2026/03/11/shorter-certs-certbot/).

## Copia, restauración y vuelta atrás

En la estación de Edward crear o elegir una clave GPG de cifrado con frase de paso y copia de recuperación fuera de AWS. Importar en el servidor solo la parte pública y autenticar su huella en el llavero del operador. En un llavero nuevo, confirmar la huella completa por un canal independiente y certificar la clave localmente antes de usar GPG en modo batch. El ensayo empleó un llavero desechable local. Al recuperar el teléfono, importar la copia de vinculación TOTP en el nuevo autenticador con la hora automática activada y comprobar en una ventana privada que la contraseña y el código nuevo abren Auditoría. Mantener esa copia separada de la contraseña y de la clave privada de GPG. Usar AWS CLI con permisos limitados al bucket privado en us-east-1 y revisar que la lectura anónima se deniega. La copia detiene los servicios durante la captura, conserva volúmenes e incluye datos, llaves de aplicación y autorizaciones de invitados. El certificado se prepara de nuevo en destino. El área temporal contiene datos sensibles durante el proceso y debe residir en disco protegido con espacio libre suficiente.

```bash
read -rp 'Huella pública completa verificada: ' HUELLA
read -rp 'Nombre del bucket privado: ' BUCKET
# Archivo público entregado y verificado por Edward.
gpg --import "$HOME/edward-publica.asc"
gpg --fingerprint "$HUELLA"
# Tras autenticar la clave en el llavero, comprobar la capacidad de cifrado.
printf 'prueba' | gpg --batch --encrypt --recipient "$HUELLA" >/dev/null
bash deploy/piloto/copia guardar "$HOME/piloto-dia1.gpg" "$HUELLA"
aws s3 cp "$HOME/piloto-dia1.gpg" "s3://$BUCKET/piloto-dia1.gpg" --region us-east-1
```

Hacer una copia diaria y otra antes de cada actualización, con nombres únicos y una ventana sin ediciones. Conservar el checkout y las imágenes de esa revisión. Probar en proyecto y host nuevos con la misma revisión, misma arquitectura y versión de PostgreSQL. Preparar TLS de ese host por separado. Autorizar únicamente durante la restauración el acceso al llavero privado de Edward. Verificar con `gpg --list-secret-keys` en el contexto de recuperación que esté disponible la clave de descifrado y con `gpg --pinentry-mode ask --decrypt "$HOME/restaurar.gpg" >/dev/null` que se pueda abrir el archivo descargado. Tras recuperar, retirar ese acceso. Una vuelta a una versión anterior con migraciones requiere recuperar la copia tomada con esa versión antes de actualizar.

```bash
# Servidor nuevo, mismo checkout, con imágenes ya transferidas.
read -rp 'IPv4 del segundo servidor: ' IP_RESTAURACION
read -rp 'Bucket privado: ' BUCKET
export PILOTO_STATE="$HOME/piloto-privado"
bash deploy/piloto/control init "$IP_RESTAURACION" 443 0.0.0.0
aws s3 cp "s3://$BUCKET/piloto-dia1.gpg" "$HOME/restaurar.gpg" --region us-east-1
bash deploy/piloto/copia restaurar "$HOME/restaurar.gpg"
# Instalar el hook anterior en el segundo servidor antes de ejecutar Certbot.
sudo certbot certonly --standalone --preferred-profile shortlived --ip-address "$IP_RESTAURACION" --cert-name piloto
bash deploy/piloto/control up
```

Validar sesión nueva, segundo factor, el mismo mensaje descifrado y los bytes de la imagen. Registrar fecha y duración. Antes de entregar la URL, comprobar el cierre de sesión del panel, ausencia de caché compartida y denegación directa de /admin, /api y Media desde Chrome sin invitación.

## Facturación y retirada

Antes de crear, Edward configura AWS Budgets → presupuesto mensual de coste → importe USD 8 para el ensayo de siete días, correo verificado y alertas reales al 50 %, 80 % y 100 %, además de una alerta de previsión. En una cuenta compartida separar los costes de Lightsail y revisar el total. Consultar gastos los días 1, 3, 7, al día siguiente y al cierre del mes. Las notificaciones pueden llegar con retraso. [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/bcm-lite-create-a-budget.html).

Al terminar la verificación, eliminar inmediatamente el servidor de restauración y liberar su IP. El séptimo día hacer la última copia, descargarla y verificar el descifrado y la integridad fuera del servidor. Una segunda restauración de cuatro horas en AWS añade otros 0,13 USD. Ejecutar `bash deploy/piloto/control stop`. En Lightsail **eliminar** ambos servidores, soltar la IP estática, revisar snapshots manuales, discos independientes y distribuciones. Archivar la copia fuera de AWS según la retención acordada, vaciar el bucket incluyendo versiones y eliminarlo. Revisar también otras regiones. Una instancia detenida y los recursos retenidos pueden seguir generando cargos. [Facturación Lightsail](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-frequently-asked-questions-faq-billing-and-account-management.html).

### Comandos de cierre

Ejecutar únicamente tras aprobar el cierre y comprobar la copia externa. En el servidor usar `bash deploy/piloto/control stop`. Desde la estación del operador con AWS CLI autenticada, sustituir los nombres por los del recurso correcto de Lightsail. Revisar los identificadores antes de cada borrado. Repetir para el servidor de restauración en cuanto termine el ensayo. Eliminar el bucket solo si se decide finalizar la retención en AWS y ya se han retirado sus objetos y versiones.

```bash
export AWS_REGION=us-east-1
read -rp 'Instancia a retirar: ' INSTANCIA
read -rp 'Nombre de su IP estática: ' IP_NOMBRE
aws lightsail get-instance --instance-name "$INSTANCIA" --query 'instance.[name,publicIpAddress,state.name]'
aws lightsail get-static-ip --static-ip-name "$IP_NOMBRE" --query 'staticIp.[name,attachedTo]'
```

```bash
aws lightsail delete-instance --instance-name "$INSTANCIA"
aws lightsail release-static-ip --static-ip-name "$IP_NOMBRE"
aws lightsail get-instances --query 'instances[].name'
aws lightsail get-static-ips --query 'staticIps[].name'
aws lightsail get-buckets --query 'buckets[].name'
# Solo con el bucket vacío y el archivo externo comprobado.
aws lightsail delete-bucket --bucket-name "$BUCKET"
```

La [IP estática asociada](https://docs.aws.amazon.com/lightsail/latest/userguide/lightsail-create-static-ip.html) se incluye en el escenario. El uso de la IP sin asociar puede generar cargos. La renovación de TLS y las operaciones de AWS requieren verificación en la cuenta de Edward.
