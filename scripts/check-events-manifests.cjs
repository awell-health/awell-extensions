/**
 * Last step of `yarn build`, so neither CI nor a publish can pass without a
 * usable events manifest for every extension that has ingestion endpoints.
 *
 * Manifests are loaded the way extension-server does, through this package's
 * `./events-manifest/<extension key>` export. An extension that gains its first
 * endpoint fails here until `build-manifests` in package.json builds its manifest.
 */
const { EventsManifestSchema } = require('@awell-health/extensions-core')
const { extensions } = require('@awell-health/awell-extensions')

const withIngestion = extensions.filter((e) => e.ingestion?.length)

if (withIngestion.length === 0) {
  throw new Error('No extension has ingestion endpoints; expected at least one')
}

for (const { key, ingestion } of withIngestion) {
  const manifest = EventsManifestSchema.parse(
    require(`@awell-health/awell-extensions/events-manifest/${key}`),
  )
  if (manifest.extension !== key) {
    throw new Error(`${key}: the manifest is for "${manifest.extension}"`)
  }

  // Every endpoint here saves something today; exempt one by key if it is
  // meant only to publish.
  for (const endpoint of ingestion) {
    const entry = manifest.endpoints.find((e) => e.key === endpoint.key)
    if (!entry?.saves?.length) {
      throw new Error(
        `${key}: the manifest records no saves for ${endpoint.key}`,
      )
    }
  }
}
