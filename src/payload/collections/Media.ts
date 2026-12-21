import { APIError, type CollectionConfig } from 'payload'
import sharp from 'sharp'
import { accesoContenido, eliminadoEn } from '../accesoContenido'

/**
 * Media — colección de infraestructura.
 *
 * Reglas duras del kit de arranque:
 *  - validación por magic bytes (no solo por extensión/MIME declarado)
 *  - conversión a WebP/AVIF
 *  - alt OBLIGATORIO: el panel debe impedir guardar sin él (criterio de
 *    aceptación de M0).
 */
export const Media: CollectionConfig = {
  slug: 'media',
  access: accesoContenido(),
  upload: {
    staticDir: '../media-uploads', // en producción, esto va a S3/MinIO vía @payloadcms/storage-s3
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    imageSizes: [
      { name: 'thumbnail', width: 400, height: undefined, formatOptions: { format: 'webp' } },
      { name: 'card', width: 800, height: undefined, formatOptions: { format: 'webp' } },
      { name: 'full', width: 1600, height: undefined, formatOptions: { format: 'webp' } },
    ],
    formatOptions: { format: 'webp', options: { quality: 82 } },
  },
  fields: [
    eliminadoEn,
    {
      name: 'alt',
      type: 'text',
      required: true,
      localized: true,
      admin: {
        description:
          'Texto alternativo obligatorio. Describe el contenido de la imagen, no repitas "foto de".',
      },
    },
    {
      name: 'creditos',
      type: 'text',
      admin: { description: 'Opcional: autor o fuente de la imagen, si aplica.' },
    },
  ],
  hooks: {
    beforeOperation: [
      async ({ args, operation, req }) => {
        if ((operation === 'create' || operation === 'update') && req.file) {
          const metadata = await sharp(req.file.data).metadata().catch(() => null)
          if (!metadata?.format || !['jpeg', 'png', 'webp'].includes(metadata.format)) {
            throw new APIError('Selecciona una imagen JPEG, PNG o WebP válida.', 400)
          }
        }
        return args
      },
    ],
  },
}
