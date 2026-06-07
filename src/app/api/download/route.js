export async function GET(request) {
  const size = parseInt(request.nextUrl.searchParams.get("size")) || (10 * 1024 * 1024);
  const res = await fetch(`https://speed.cloudflare.com/__down?bytes=${size}`);
  const buffer = await res.arrayBuffer();
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
    },
  });
}