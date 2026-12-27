import { Map, MapControls, MapMarker, MarkerContent, MarkerPopup } from '@/components/ui/map'

// A starting point to copy from. Opens at /map-example while running `npm run dev`; it is left out of the built site.
const DARJEELING = [88.2636, 27.036] // [longitude, latitude]: the reverse of the order this site stores

export default function BasicMap() {
  return (
    <div className="page">
      <h1>Basic map</h1>
      <div className="h-[400px] overflow-hidden rounded-xl border border-border">
        <Map center={DARJEELING} zoom={11}>
          <MapControls />
          <MapMarker longitude={DARJEELING[0]} latitude={DARJEELING[1]}>
            <MarkerContent><div className="h-4 w-4 rounded-full border-2 border-background bg-forest shadow-lg" /></MarkerContent>
            <MarkerPopup className="max-w-60 text-sm">
              <p className="font-semibold">Darjeeling</p>
              <p className="text-muted-foreground">West Bengal</p>
            </MarkerPopup>
          </MapMarker>
        </Map>
      </div>
    </div>
  )
}
