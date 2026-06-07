import { NextResponse } from "next/server";

export async function GET(request) {
  const searchParams = request.nextUrl.searchParams;
  const size = parseInt(searchParams.get("size") || (10 * 1024 * 1024).toString());
  const buffer = Buffer.alloc(size, 0);
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": size.toString(),
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      "Pragma": "no-cache",
    },
  });
}

export async function POST(request) {
  const data = await request.arrayBuffer();
  const size = data.byteLength;
  return NextResponse.json({ received: size }, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
    },
  });
}