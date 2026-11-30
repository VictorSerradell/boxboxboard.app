// app/api/map-tile/route.ts
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const z = Number(searchParams.get("z"));
  const x = Number(searchParams.get("x"));
  const y = Number(searchParams.get("y"));
  const theme = searchParams.get("theme") === "light" ? "light" : "dark";

  // Only whole tile coordinates inside the zoom level's grid reach CARTO.
  const max = 2 ** z;
  const valid =
    Number.isInteger(z) && z >= 0 && z <= 20 &&
    Number.isInteger(x) && x >= 0 && x < max &&
    Number.isInteger(y) && y >= 0 && y < max;
  if (!valid) {
    return NextResponse.json({ error: "Invalid tile" }, { status: 400 });
  }

  // Identificador de capa de CARTO Basemaps
  const mapStyle = theme === "dark" ? "dark_all" : "light_all";

  // Con CARTO_API_KEY (variable de entorno, nunca en el código) se usa el
  // endpoint con clave; sin ella, los tiles públicos de CARTO.
  const apiKey = process.env.CARTO_API_KEY;
  const cartoUrl = apiKey
    ? `https://basemaps.cartocdn.com/rastertiles/${mapStyle}/${z}/${x}/${y}.png?key=${encodeURIComponent(apiKey)}`
    : `https://a.basemaps.cartocdn.com/${mapStyle}/${z}/${x}/${y}.png`;

  try {
    const response = await fetch(cartoUrl, {
      headers: {
        "User-Agent": "BoxBoxBoard/1.0 (https://www.boxboxboard.app)",
        Accept: "image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      },
      cache: "force-cache",
    });

    if (!response.ok) {
      console.error(
        `[CARTO Proxy Error] Status ${response.status} for tile ${z}/${x}/${y}`,
      );
      return NextResponse.json(
        { error: "Failed to fetch tile from CARTO" },
        { status: response.status },
      );
    }

    const imageBuffer = await response.arrayBuffer();
    return new NextResponse(imageBuffer, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=604800, immutable",
      },
    });
  } catch (error) {
    console.error("[CARTO Proxy Server Error]", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
