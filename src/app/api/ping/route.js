export async function GET() {
  const start = Date.now();
  await fetch("https://speed.cloudflare.com/__up?bytes=0", { method: "POST" });
  const ms = Date.now() - start;
  return Response.json({ ms });
}